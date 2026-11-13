import { Inject, Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import * as amqp from 'amqplib';
import type pg from 'pg';
import { DB_POOL, withTransaction } from './database.provider.js';
import { AnalyticsService } from './analytics.service.js';

interface MessageEnvelope<T = Record<string, unknown>> {
  eventId?: string;
  eventType?: string;
  aggregateId?: string;
  occurredAt?: string;
  payload?: T;
}

interface ProfileMappingData {
  profileId?: string;
  accountId?: string;
  username?: string;
}

interface LinkClickData {
  linkId?: string;
  profileId?: string;
  referrer?: string;
}

@Injectable()
export class AmqpConsumerService implements OnModuleInit {
  private readonly logger = new Logger(AmqpConsumerService.name);

  constructor(
    @Inject(DB_POOL) private readonly pool: pg.Pool,
    private readonly analyticsService: AnalyticsService,
  ) {}

  async onModuleInit(): Promise<void> {
    const url = process.env['RABBITMQ_URL'];
    if (!url) return;

    try {
      await this.initBrokerConnection(url);
    } catch (error) {
      this.logger.error('Failed to initialize AMQP connection', error);
    }
  }

  private async initBrokerConnection(url: string): Promise<void> {
    const conn = await amqp.connect(url);
    const ch = await conn.createChannel();

    const profileMappingQueue =
      process.env['RABBITMQ_QUEUE_PROFILE_MAPPING'] || 'analytics.profile-mapping.queue';
    const clicksQueue =
      process.env['RABBITMQ_QUEUE_CLICKS'] || 'analytics.clicks.queue';

    const queueOpts: amqp.Options.AssertQueue = {
      durable: true,
      arguments: { 'x-dead-letter-exchange': 'symbiolink.events.dlx' },
    };

    await ch.assertQueue(profileMappingQueue, queueOpts);
    await ch.assertQueue(clicksQueue, queueOpts);

    await ch.consume(profileMappingQueue, (msg) => this.handleProfileMappingMessage(ch, msg));
    await ch.consume(clicksQueue, (msg) => this.handleClickMessage(ch, msg));
  }

  private async handleProfileMappingMessage(
    ch: amqp.Channel,
    msg: amqp.ConsumeMessage | null,
  ): Promise<void> {
    await this.consumeIdempotently<ProfileMappingData>(ch, msg, {
      eventType: 'profile.created',
      applyWrite: async (data, client) => {
        if (data.profileId && data.accountId && data.username) {
          await this.analyticsService.saveMapping(
            { profileId: data.profileId, accountId: data.accountId, username: data.username },
            client,
          );
        }
      },
    });
  }

  private async handleClickMessage(
    ch: amqp.Channel,
    msg: amqp.ConsumeMessage | null,
  ): Promise<void> {
    await this.consumeIdempotently<LinkClickData>(ch, msg, {
      eventType: 'analytics.link.clicked',
      applyWrite: async (data, client) => {
        if (data.linkId && data.profileId) {
          await this.analyticsService.recordClick(
            { linkId: data.linkId, profileId: data.profileId, referrer: data.referrer },
            client,
          );
        }
      },
    });
  }

  private async consumeIdempotently<T>(
    ch: amqp.Channel,
    msg: amqp.ConsumeMessage | null,
    handler: { eventType: string; applyWrite: (data: T, client: pg.PoolClient) => Promise<void> },
  ): Promise<void> {
    if (!msg) return;
    try {
      const parsed = JSON.parse(msg.content.toString()) as MessageEnvelope<T> & T;
      const data = parsed.payload ?? parsed;
      const processed = await this.executeInInboxTransaction(parsed.eventId, handler, data);
      if (!processed) {
        this.logger.log(`Duplicate ${handler.eventType} event ignored: ${parsed.eventId}`);
      }
      ch.ack(msg);
    } catch (error) {
      this.logger.error(`Failed to process ${handler.eventType} message`, error);
      ch.nack(msg, false, false);
    }
  }

  private executeInInboxTransaction<T>(
    eventId: string | undefined,
    handler: { eventType: string; applyWrite: (data: T, client: pg.PoolClient) => Promise<void> },
    data: T,
  ): Promise<boolean> {
    return withTransaction(this.pool, async (client) => {
      if (eventId && !(await this.recordInboxEvent(client, eventId, handler.eventType))) {
        return false;
      }
      await handler.applyWrite(data, client);
      return true;
    });
  }

  private async recordInboxEvent(
    client: pg.PoolClient,
    eventId: string,
    eventType: string,
  ): Promise<boolean> {
    const res = await client.query(
      `INSERT INTO analytics_infra.inbox_events (event_id, event_type)
       VALUES ($1, $2)
       ON CONFLICT (event_id) DO NOTHING`,
      [eventId, eventType],
    );
    return (res.rowCount ?? 0) > 0;
  }
}
