import { Inject, Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import * as amqp from 'amqplib';
import type pg from 'pg';
import { DB_POOL } from './database.provider.js';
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
    if (!msg) return;
    try {
      const parsed = JSON.parse(msg.content.toString()) as MessageEnvelope<ProfileMappingData> & ProfileMappingData;
      const data = parsed.payload ?? parsed;
      const eventId = parsed.eventId;

      if (eventId && !(await this.recordInboxEvent(eventId, 'profile.created'))) {
        this.logger.log(`Duplicate profile mapping event ignored: ${eventId}`);
        ch.ack(msg);
        return;
      }

      if (data.profileId && data.accountId && data.username) {
        await this.analyticsService.saveMapping(data.profileId, data.accountId, data.username);
      }
      ch.ack(msg);
    } catch (error) {
      this.logger.error('Failed to process profile mapping message', error);
      ch.nack(msg, false, false);
    }
  }

  private async handleClickMessage(
    ch: amqp.Channel,
    msg: amqp.ConsumeMessage | null,
  ): Promise<void> {
    if (!msg) return;
    try {
      const parsed = JSON.parse(msg.content.toString()) as MessageEnvelope<LinkClickData> & LinkClickData;
      const data = parsed.payload ?? parsed;
      const eventId = parsed.eventId;

      if (eventId && !(await this.recordInboxEvent(eventId, 'analytics.link.clicked'))) {
        this.logger.log(`Duplicate click event ignored: ${eventId}`);
        ch.ack(msg);
        return;
      }

      if (data.linkId && data.profileId) {
        await this.analyticsService.recordClick(data.linkId, data.profileId, data.referrer);
      }
      ch.ack(msg);
    } catch (error) {
      this.logger.error('Failed to process click message', error);
      ch.nack(msg, false, false);
    }
  }

  private async recordInboxEvent(eventId: string, eventType: string): Promise<boolean> {
    const res = await this.pool.query(
      `INSERT INTO analytics_infra.inbox_events (event_id, event_type)
       VALUES ($1, $2)
       ON CONFLICT (event_id) DO NOTHING`,
      [eventId, eventType],
    );
    return (res.rowCount ?? 0) > 0;
  }
}
