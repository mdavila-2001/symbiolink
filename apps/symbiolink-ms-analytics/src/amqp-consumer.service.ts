import {
  Inject,
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import * as amqp from 'amqplib';
import type pg from 'pg';
import { DB_POOL, withTransaction } from './database.provider.js';
import { AnalyticsService } from './analytics.service.js';

export type ConsumerHealthStatus = 'connected' | 'disconnected' | 'disabled';

const BASE_RECONNECT_DELAY_MS = 1000;
const MAX_RECONNECT_DELAY_MS = 30_000;
const MAX_BACKOFF_EXPONENT = 5;
const PROFILE_MAPPING_QUEUE_DEFAULT = 'analytics.profile-mapping.queue';
const CLICKS_QUEUE_DEFAULT = 'analytics.clicks.queue';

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
export class AmqpConsumerService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(AmqpConsumerService.name);
  private status: ConsumerHealthStatus = 'disabled';
  private reconnectAttempt = 0;
  private reconnectTimer?: ReturnType<typeof setTimeout>;
  private destroyed = false;
  private connection?: amqp.ChannelModel;
  private channel?: amqp.Channel;

  constructor(
    @Inject(DB_POOL) private readonly pool: pg.Pool,
    private readonly analyticsService: AnalyticsService,
  ) {}

  getHealthStatus(): ConsumerHealthStatus {
    return this.status;
  }

  async onModuleInit(): Promise<void> {
    const url = process.env['RABBITMQ_URL'];
    if (!url) {
      this.status = 'disabled';
      return;
    }
    this.status = 'disconnected';
    await this.connectWithRetry(url);
  }

  async onModuleDestroy(): Promise<void> {
    this.destroyed = true;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = undefined;
    }
    await this.closeHandles();
  }

  private async connectWithRetry(url: string): Promise<void> {
    if (this.destroyed) return;
    try {
      await this.initBrokerConnection(url);
      this.reconnectAttempt = 0;
      this.status = 'connected';
    } catch (error) {
      this.status = 'disconnected';
      this.logger.error('Failed to connect to RabbitMQ; scheduling retry', error);
      this.scheduleReconnect(url);
    }
  }

  private scheduleReconnect(url: string): void {
    if (this.destroyed || this.reconnectTimer) return;
    const exponent = Math.min(this.reconnectAttempt, MAX_BACKOFF_EXPONENT);
    const delayMs = Math.min(BASE_RECONNECT_DELAY_MS * 2 ** exponent, MAX_RECONNECT_DELAY_MS);
    this.reconnectAttempt += 1;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = undefined;
      void this.connectWithRetry(url);
    }, delayMs);
  }

  private handleDisconnect(url: string, error?: unknown): void {
    if (error) {
      this.logger.error('RabbitMQ connection interrupted', error);
    }
    if (this.destroyed) return;
    this.status = 'disconnected';
    this.scheduleReconnect(url);
  }

  private async closeHandles(): Promise<void> {
    await this.channel?.close().catch((err) => this.logger.warn('Channel close error', err));
    await this.connection?.close().catch((err) => this.logger.warn('Connection close error', err));
    this.channel = undefined;
    this.connection = undefined;
  }

  private async initBrokerConnection(url: string): Promise<void> {
    await this.closeHandles();
    try {
      const conn = await amqp.connect(url);
      this.connection = conn;
      conn.on('error', (err) => this.handleDisconnect(url, err));
      conn.on('close', () => this.handleDisconnect(url));

      const ch = await conn.createChannel();
      this.channel = ch;
      ch.on('error', (err) => this.handleDisconnect(url, err));
      ch.on('close', () => this.handleDisconnect(url));

      await this.subscribeQueues(ch);
    } catch (error: unknown) {
      await this.closeHandles();
      throw error;
    }
  }

  private async subscribeQueues(ch: amqp.Channel): Promise<void> {
    const mappingQueue =
      process.env['RABBITMQ_QUEUE_PROFILE_MAPPING'] ||
      PROFILE_MAPPING_QUEUE_DEFAULT;
    const clicksQueue =
      process.env['RABBITMQ_QUEUE_CLICKS'] || CLICKS_QUEUE_DEFAULT;
    await ch.checkQueue(mappingQueue);
    await ch.checkQueue(clicksQueue);

    await ch.consume(mappingQueue, (msg) =>
      this.handleProfileMappingMessage(ch, msg),
    );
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
