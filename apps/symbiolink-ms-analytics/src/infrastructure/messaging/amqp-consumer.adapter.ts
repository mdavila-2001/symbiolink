import {
  Inject,
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import * as amqp from 'amqplib';
import { RecordClickUseCase } from '../../application/use-cases/record-click.use-case.js';
import { SaveProfileMappingUseCase } from '../../application/use-cases/save-profile-mapping.use-case.js';
import {
  INBOX_TRANSACTION_EXECUTOR,
  type InboxTransactionExecutor,
  type TransactionSession,
} from '../../domain/ports/analytics-repository.port.js';

export type ConsumerHealthStatus = 'connected' | 'disconnected' | 'disabled';

const BASE_RECONNECT_DELAY_MS = 1000;
const MAX_RECONNECT_DELAY_MS = 30_000;
const MAX_BACKOFF_EXPONENT = 5;
const PROFILE_MAPPING_QUEUE_DEFAULT = 'analytics.profile-mapping.queue';
const CLICKS_QUEUE_DEFAULT = 'analytics.clicks.queue';
const PROFILE_CREATED_EVENT = 'profile.created';
const LINK_CLICKED_EVENT = 'analytics.link.clicked';

interface MessageEnvelope<T = Record<string, unknown>> {
  eventId?: string;
  eventType?: string;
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

interface ConsumerMessageHandler<T> {
  readonly eventType: string;
  readonly applyWrite: (data: T, session: TransactionSession) => Promise<void>;
}

@Injectable()
export class AmqpConsumerAdapter implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(AmqpConsumerAdapter.name);
  private status: ConsumerHealthStatus = 'disabled';
  private reconnectAttempt = 0;
  private reconnectTimer?: ReturnType<typeof setTimeout>;
  private destroyed = false;
  private connection?: amqp.ChannelModel;
  private channel?: amqp.Channel;

  public constructor(
    @Inject(INBOX_TRANSACTION_EXECUTOR)
    private readonly inboxExecutor: InboxTransactionExecutor,
    private readonly saveProfileMapping: SaveProfileMappingUseCase,
    private readonly recordClick: RecordClickUseCase,
  ) {}

  public getHealthStatus(): ConsumerHealthStatus {
    return this.status;
  }

  public async onModuleInit(): Promise<void> {
    const url = process.env['RABBITMQ_URL'];
    if (!url) {
      this.status = 'disabled';
      return;
    }
    this.status = 'disconnected';
    await this.connectWithRetry(url);
  }

  public async onModuleDestroy(): Promise<void> {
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
    const delayMs = Math.min(
      BASE_RECONNECT_DELAY_MS * 2 ** exponent,
      MAX_RECONNECT_DELAY_MS,
    );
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
    await this.channel
      ?.close()
      .catch((err) => this.logger.warn('Channel close error', err));
    await this.connection
      ?.close()
      .catch((err) => this.logger.warn('Connection close error', err));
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
      eventType: PROFILE_CREATED_EVENT,
      applyWrite: async (data, session) => {
        if (data.profileId && data.accountId && data.username) {
          await this.saveProfileMapping.execute(
            {
              profileId: data.profileId,
              accountId: data.accountId,
              username: data.username,
            },
            session,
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
      eventType: LINK_CLICKED_EVENT,
      applyWrite: async (data, session) => {
        if (data.linkId && data.profileId) {
          await this.recordClick.execute(
            {
              linkId: data.linkId,
              profileId: data.profileId,
              referrer: data.referrer,
            },
            session,
          );
        }
      },
    });
  }

  private async consumeIdempotently<T>(
    ch: amqp.Channel,
    msg: amqp.ConsumeMessage | null,
    handler: ConsumerMessageHandler<T>,
  ): Promise<void> {
    if (!msg) return;
    try {
      const parsed = JSON.parse(msg.content.toString()) as MessageEnvelope<T> & T;
      const data = parsed.payload ?? parsed;
      const processed = await this.inboxExecutor.runIdempotently(
        parsed.eventId,
        handler.eventType,
        (session) => handler.applyWrite(data, session),
      );
      if (!processed) {
        this.logger.log(
          `Duplicate ${handler.eventType} event ignored: ${parsed.eventId}`,
        );
      }
      ch.ack(msg);
    } catch (error) {
      this.logger.error(`Failed to process ${handler.eventType} message`, error);
      ch.nack(msg, false, false);
    }
  }
}
