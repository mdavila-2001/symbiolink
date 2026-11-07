import {
  Inject,
  Injectable,
  Logger,
  OnModuleDestroy,
  Optional,
} from '@nestjs/common';
import amqplib from 'amqplib';
import {
  TEMPLATE_CONFIG,
  type TemplateConfig,
} from '../../config/template.config.js';
import type { OutboxEvent } from '../../domain/models/outbox-event.model.js';
import type { EventPublisher } from '../../domain/ports/event-publisher.port.js';

export const AMQP_CONNECTOR = Symbol('AMQP_CONNECTOR');
const CONFIRM_TIMEOUT_MS = 5000;
const MAX_CONNECT_ATTEMPTS = 3;
const BASE_BACKOFF_MS = 50;

export interface PublishMessageOptions {
  readonly persistent: boolean;
  readonly contentType: string;
  readonly messageId: string;
  readonly type: string;
  readonly timestamp: number;
}

export interface AmqpConfirmChannelLike {
  assertExchange(
    exchange: string,
    type: string,
    options: { readonly durable: boolean },
  ): Promise<unknown>;
  publish(
    exchange: string,
    routingKey: string,
    content: Buffer,
    options: PublishMessageOptions,
    callback: (err: Error | null) => void,
  ): boolean;
  on(event: string, listener: (...args: unknown[]) => void): void;
  once(event: string, listener: (...args: unknown[]) => void): void;
  close(): Promise<void>;
}

export interface AmqpConnectionLike {
  createConfirmChannel(): Promise<AmqpConfirmChannelLike>;
  on(event: string, listener: (...args: unknown[]) => void): void;
  close(): Promise<void>;
}

export type AmqpConnector = (url: string) => Promise<AmqpConnectionLike>;

interface ConfirmSettlementState {
  drained: boolean;
  confirmed: boolean;
  confirmErr: Error | null;
  readonly timer: ReturnType<typeof setTimeout>;
  readonly resolve: () => void;
  readonly reject: (err: Error) => void;
}

const defaultAmqpConnector: AmqpConnector = async (url: string) =>
  (await amqplib.connect(url)) as unknown as AmqpConnectionLike;

@Injectable()
export class RabbitMqEventPublisherAdapter
  implements EventPublisher, OnModuleDestroy
{
  private readonly logger = new Logger(RabbitMqEventPublisherAdapter.name);
  private connection?: AmqpConnectionLike;
  private channel?: AmqpConfirmChannelLike;
  private connectingPromise?: Promise<AmqpConfirmChannelLike>;
  private readonly connectFn: AmqpConnector;

  public constructor(
    @Inject(TEMPLATE_CONFIG)
    private readonly config: TemplateConfig,
    @Optional()
    @Inject(AMQP_CONNECTOR)
    connector?: AmqpConnector,
  ) {
    this.connectFn = connector ?? defaultAmqpConnector;
  }

  public async publish(event: OutboxEvent): Promise<void> {
    const channel = await this.ensureChannel();
    const content = this.serializeEvent(event);
    const options: PublishMessageOptions = {
      persistent: true,
      contentType: 'application/json',
      messageId: event.eventId,
      type: event.eventType,
      timestamp: event.createdAt.getTime(),
    };
    await this.publishWithConfirm(channel, event.eventType, content, options);
  }

  public async onModuleDestroy(): Promise<void> {
    const currentChannel = this.channel;
    const currentConnection = this.connection;
    this.resetState();
    try {
      if (currentChannel) {
        await currentChannel.close();
      }
    } finally {
      if (currentConnection) {
        await currentConnection.close();
      }
    }
  }

  private serializeEvent(event: OutboxEvent): Buffer {
    return Buffer.from(
      JSON.stringify({
        eventId: event.eventId,
        eventType: event.eventType,
        aggregateId: event.aggregateId,
        occurredAt: event.createdAt.toISOString(),
        payload: event.payload,
      }),
      'utf8',
    );
  }

  private publishWithConfirm(
    channel: AmqpConfirmChannelLike,
    routingKey: string,
    content: Buffer,
    options: PublishMessageOptions,
  ): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      const state = this.createSettlementState(resolve, reject);
      const wroteImmediately = channel.publish(
        this.config.rabbitmqExchange,
        routingKey,
        content,
        options,
        (err) => this.onBrokerConfirm(state, err),
      );
      this.handleWriteBackpressure(channel, state, wroteImmediately);
    });
  }

  private createSettlementState(
    resolve: () => void,
    reject: (err: Error) => void,
  ): ConfirmSettlementState {
    const timer = setTimeout(() => {
      this.resetState();
      reject(new Error('RabbitMQ publisher confirm timed out.'));
    }, CONFIRM_TIMEOUT_MS);
    timer.unref();
    return { drained: false, confirmed: false, confirmErr: null, timer, resolve, reject };
  }

  private onBrokerConfirm(
    state: ConfirmSettlementState,
    err: Error | null,
  ): void {
    state.confirmErr = err;
    state.confirmed = true;
    this.trySettleConfirm(state);
  }

  private handleWriteBackpressure(
    channel: AmqpConfirmChannelLike,
    state: ConfirmSettlementState,
    wroteImmediately: boolean,
  ): void {
    if (wroteImmediately) {
      state.drained = true;
      this.trySettleConfirm(state);
      return;
    }
    channel.once('drain', () => {
      state.drained = true;
      this.trySettleConfirm(state);
    });
  }

  private trySettleConfirm(state: ConfirmSettlementState): void {
    if (!state.confirmed || !state.drained) {
      return;
    }
    clearTimeout(state.timer);
    if (state.confirmErr) {
      state.reject(state.confirmErr);
      return;
    }
    state.resolve();
  }

  private async ensureChannel(): Promise<AmqpConfirmChannelLike> {
    if (this.channel) {
      return this.channel;
    }
    if (!this.connectingPromise) {
      this.connectingPromise = this.connectWithRetry().finally(() => {
        this.connectingPromise = undefined;
      });
    }
    return this.connectingPromise;
  }

  private async connectWithRetry(): Promise<AmqpConfirmChannelLike> {
    let lastError: unknown;
    for (let attempt = 1; attempt <= MAX_CONNECT_ATTEMPTS; attempt += 1) {
      try {
        return await this.openConfirmChannel();
      } catch (error: unknown) {
        lastError = error;
        this.resetState();
        if (attempt < MAX_CONNECT_ATTEMPTS) {
          await this.delay(BASE_BACKOFF_MS * attempt);
        }
      }
    }
    throw lastError instanceof Error
      ? lastError
      : new Error('Unable to connect to RabbitMQ broker.');
  }

  private async openConfirmChannel(): Promise<AmqpConfirmChannelLike> {
    const conn = await this.connectFn(this.config.rabbitmqUrl);
    this.attachConnectionListeners(conn);
    const ch = await conn.createConfirmChannel();
    this.attachChannelListeners(ch);
    await ch.assertExchange(this.config.rabbitmqExchange, 'topic', {
      durable: true,
    });
    this.connection = conn;
    this.channel = ch;
    return ch;
  }

  private attachConnectionListeners(conn: AmqpConnectionLike): void {
    conn.on('error', (err: unknown) => {
      const msg = err instanceof Error ? err.message : 'AMQP connection error';
      this.logger.warn(msg);
      this.resetState();
    });
    conn.on('close', () => {
      this.resetState();
    });
  }

  private attachChannelListeners(ch: AmqpConfirmChannelLike): void {
    ch.on('error', (err: unknown) => {
      const msg = err instanceof Error ? err.message : 'AMQP channel error';
      this.logger.warn(msg);
      this.channel = undefined;
    });
    ch.on('close', () => {
      this.channel = undefined;
    });
  }

  private resetState(): void {
    this.channel = undefined;
    this.connection = undefined;
  }

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => {
      const timer = setTimeout(resolve, ms);
      timer.unref();
    });
  }
}
