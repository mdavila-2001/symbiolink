import { EventEmitter } from 'node:events';
import type { TemplateConfig } from '../../config/template.config.js';
import { OutboxEvent } from '../../domain/models/outbox-event.model.js';
import {
  RabbitMqEventPublisherAdapter,
  type AmqpConfirmChannelLike,
  type AmqpConnectionLike,
  type AmqpConnector,
} from './rabbitmq-event-publisher.adapter.js';

function createConfirmChannelMock(options?: {
  readonly publishError?: Error;
  readonly backpressure?: boolean;
}) {
  const emitter = new EventEmitter();
  const assertExchange = vi.fn().mockResolvedValue({});
  const close = vi.fn().mockResolvedValue(undefined);
  const publish = vi.fn(
    (
      _exchange: string,
      _routingKey: string,
      _content: Buffer,
      _opts: unknown,
      callback: (err: Error | null) => void,
    ) => {
      if (options?.backpressure) {
        setTimeout(() => {
          emitter.emit('drain');
          callback(options?.publishError ?? null);
        }, 5);
        return false;
      }
      queueMicrotask(() => callback(options?.publishError ?? null));
      return true;
    },
  );

  const channel: AmqpConfirmChannelLike & { emitter: EventEmitter } = {
    emitter,
    assertExchange,
    publish,
    close,
    on: (event, listener) => {
      emitter.on(event, listener);
    },
    once: (event, listener) => {
      emitter.once(event, listener);
    },
  };
  return { channel, assertExchange, publish, close };
}

function createConnectionMock(channel: AmqpConfirmChannelLike) {
  const emitter = new EventEmitter();
  const createConfirmChannel = vi.fn().mockResolvedValue(channel);
  const close = vi.fn().mockResolvedValue(undefined);
  const connection: AmqpConnectionLike & { emitter: EventEmitter } = {
    emitter,
    createConfirmChannel,
    close,
    on: (event, listener) => {
      emitter.on(event, listener);
    },
  };
  return { connection, createConfirmChannel, close };
}

describe('RabbitMqEventPublisherAdapter (ConfirmChannel & Reconnection)', () => {
  const config: TemplateConfig = {
    port: 3001,
    mongoUri: 'mongodb://localhost:27017/symbiolink_template_db',
    mongoDbName: 'symbiolink_template_db',
    rabbitmqUrl: 'amqp://localhost:5672',
    rabbitmqExchange: 'symbiolink.events.topic',
    outboxPollIntervalMs: 5000,
  };

  it('publishes via ConfirmChannel, waits for broker ACK, respects backpressure drain, and closes cleanly', async () => {
    const { channel, assertExchange, publish, close: closeChannel } =
      createConfirmChannelMock({ backpressure: true });
    const { connection, createConfirmChannel, close: closeConn } =
      createConnectionMock(channel);
    const connector: AmqpConnector = vi.fn().mockResolvedValue(connection);

    const adapter = new RabbitMqEventPublisherAdapter(config, connector);
    const event = OutboxEvent.createPolicyChanged({
      templateId: 'creator',
      isPremium: true,
      active: true,
      version: 2,
    });

    await adapter.publish(event);

    expect(createConfirmChannel).toHaveBeenCalledTimes(1);
    expect(assertExchange).toHaveBeenCalledWith(
      'symbiolink.events.topic',
      'topic',
      { durable: true },
    );
    expect(publish).toHaveBeenCalledWith(
      'symbiolink.events.topic',
      'template.policy.changed',
      expect.any(Buffer),
      expect.objectContaining({
        persistent: true,
        contentType: 'application/json',
        messageId: event.eventId,
        type: 'template.policy.changed',
      }),
      expect.any(Function),
    );

    await adapter.onModuleDestroy();
    expect(closeChannel).toHaveBeenCalledTimes(1);
    expect(closeConn).toHaveBeenCalledTimes(1);
  });

  it('rejects publish when broker NACKs or confirm callback returns error, keeping event pending', async () => {
    const { channel } = createConfirmChannelMock({
      publishError: new Error('Broker NACK'),
    });
    const { connection } = createConnectionMock(channel);
    const connector: AmqpConnector = vi.fn().mockResolvedValue(connection);

    const adapter = new RabbitMqEventPublisherAdapter(config, connector);
    const event = OutboxEvent.createDeactivated('creator', 3);

    await expect(adapter.publish(event)).rejects.toThrow('Broker NACK');
  });

  it('clears cached connection/channel on close or error and reconnects safely without concurrent connection storms', async () => {
    const first = createConfirmChannelMock();
    const firstConn = createConnectionMock(first.channel);
    const second = createConfirmChannelMock();
    const secondConn = createConnectionMock(second.channel);

    const connector: AmqpConnector = vi
      .fn()
      .mockResolvedValueOnce(firstConn.connection)
      .mockResolvedValueOnce(secondConn.connection);

    const adapter = new RabbitMqEventPublisherAdapter(config, connector);
    const event = OutboxEvent.createDeactivated('dark', 3);

    await Promise.all([adapter.publish(event), adapter.publish(event)]);
    expect(connector).toHaveBeenCalledTimes(1);

    first.channel.emitter.emit('error', new Error('Channel socket error'));
    firstConn.connection.emitter.emit('close');

    await adapter.publish(event);
    expect(connector).toHaveBeenCalledTimes(2);
    expect(second.publish).toHaveBeenCalledTimes(1);
  });
});
