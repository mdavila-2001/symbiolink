import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as amqp from 'amqplib';
import type { RecordClickUseCase } from '../../application/use-cases/record-click.use-case.js';
import type { SaveProfileMappingUseCase } from '../../application/use-cases/save-profile-mapping.use-case.js';
import type {
  InboxTransactionExecutor,
  TransactionSession,
} from '../../domain/ports/analytics-repository.port.js';
import { AmqpConsumerAdapter } from './amqp-consumer.adapter.js';

vi.mock('amqplib', () => ({
  connect: vi.fn(),
}));

describe('AmqpConsumerAdapter', () => {
  let adapter: AmqpConsumerAdapter;
  let fakeSession: TransactionSession;
  let inboxExecutor: { runIdempotently: ReturnType<typeof vi.fn<InboxTransactionExecutor['runIdempotently']>> };
  let saveMapping: { execute: ReturnType<typeof vi.fn> };
  let recordClick: { execute: ReturnType<typeof vi.fn> };
  let mockChannel: { ack: ReturnType<typeof vi.fn>; nack: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    fakeSession = { __opaqueSession: true };
    inboxExecutor = {
      runIdempotently: vi.fn(async (_id, _type, work: (session: TransactionSession) => Promise<void>) => {
        await work(fakeSession);
        return true;
      }),
    };
    saveMapping = { execute: vi.fn().mockResolvedValue(undefined) };
    recordClick = { execute: vi.fn().mockResolvedValue(undefined) };
    mockChannel = { ack: vi.fn(), nack: vi.fn() };
    adapter = new AmqpConsumerAdapter(
      inboxExecutor,
      saveMapping as unknown as SaveProfileMappingUseCase,
      recordClick as unknown as RecordClickUseCase,
    );
  });

  it('processes profile.created event inside inbox transaction and acks message', async () => {
    const envelope = {
      eventId: '11111111-1111-4111-8111-111111111111',
      eventType: 'profile.created',
      payload: {
        profileId: '22222222-2222-4222-8222-222222222222',
        accountId: '33333333-3333-4333-8333-333333333333',
        username: 'alice',
      },
    };
    const msg = { content: Buffer.from(JSON.stringify(envelope)) } as amqp.ConsumeMessage;

    await (adapter as unknown as { handleProfileMappingMessage(c: unknown, m: unknown): Promise<void> })
      .handleProfileMappingMessage(mockChannel, msg);

    expect(inboxExecutor.runIdempotently).toHaveBeenCalledWith(
      envelope.eventId,
      'profile.created',
      expect.any(Function),
    );
    expect(saveMapping.execute).toHaveBeenCalledWith(envelope.payload, fakeSession);
    expect(mockChannel.ack).toHaveBeenCalledWith(msg);
  });

  it('acks duplicate event without invoking use cases', async () => {
    inboxExecutor.runIdempotently.mockResolvedValueOnce(false);
    const msg = {
      content: Buffer.from(
        JSON.stringify({
          eventId: '11111111-1111-4111-8111-111111111111',
          payload: { profileId: 'p', accountId: 'a', username: 'u' },
        }),
      ),
    } as amqp.ConsumeMessage;

    await (adapter as unknown as { handleProfileMappingMessage(c: unknown, m: unknown): Promise<void> })
      .handleProfileMappingMessage(mockChannel, msg);

    expect(saveMapping.execute).not.toHaveBeenCalled();
    expect(mockChannel.ack).toHaveBeenCalledWith(msg);
  });

  it('processes analytics.link.clicked event with flat payload inside the inbox transaction', async () => {
    const flatEvent = {
      eventId: '44444444-4444-4444-8444-444444444444',
      linkId: '55555555-5555-4555-8555-555555555555',
      profileId: '66666666-6666-4666-8666-666666666666',
      referrer: 'https://twitter.com',
    };
    const msg = { content: Buffer.from(JSON.stringify(flatEvent)) } as amqp.ConsumeMessage;

    await (adapter as unknown as { handleClickMessage(c: unknown, m: unknown): Promise<void> })
      .handleClickMessage(mockChannel, msg);

    expect(inboxExecutor.runIdempotently).toHaveBeenCalledWith(
      flatEvent.eventId,
      'analytics.link.clicked',
      expect.any(Function),
    );
    expect(recordClick.execute).toHaveBeenCalledWith(
      { linkId: flatEvent.linkId, profileId: flatEvent.profileId, referrer: flatEvent.referrer },
      fakeSession,
    );
    expect(mockChannel.ack).toHaveBeenCalledWith(msg);
    expect(mockChannel.nack).not.toHaveBeenCalled();
  });

  it('nacks malformed json without touching the inbox', async () => {
    const badMsg = { content: Buffer.from('invalid-json{{{') } as amqp.ConsumeMessage;

    await (adapter as unknown as { handleClickMessage(c: unknown, m: unknown): Promise<void> })
      .handleClickMessage(mockChannel, badMsg);

    expect(inboxExecutor.runIdempotently).not.toHaveBeenCalled();
    expect(mockChannel.nack).toHaveBeenCalledWith(badMsg, false, false);
    expect(mockChannel.ack).not.toHaveBeenCalled();
  });

  it('nacks to DLQ when business write fails or JSON is malformed', async () => {
    recordClick.execute.mockRejectedValueOnce(new Error('DB failure'));
    const validMsg = {
      content: Buffer.from(
        JSON.stringify({
          eventId: '77777777-7777-4777-8777-777777777777',
          linkId: '55555555-5555-4555-8555-555555555555',
          profileId: '66666666-6666-4666-8666-666666666666',
        }),
      ),
    } as amqp.ConsumeMessage;

    await (adapter as unknown as { handleClickMessage(c: unknown, m: unknown): Promise<void> })
      .handleClickMessage(mockChannel, validMsg);
    expect(mockChannel.nack).toHaveBeenCalledWith(validMsg, false, false);

    const badMsg = { content: Buffer.from('{bad-json') } as amqp.ConsumeMessage;
    await (adapter as unknown as { handleClickMessage(c: unknown, m: unknown): Promise<void> })
      .handleClickMessage(mockChannel, badMsg);
    expect(mockChannel.nack).toHaveBeenCalledWith(badMsg, false, false);
  });

  describe('queue verification and reconnect backoff', () => {
    const channelWith = (overrides: Record<string, unknown> = {}) => ({
      assertQueue: vi.fn(),
      checkQueue: vi.fn().mockResolvedValue({}),
      consume: vi.fn().mockResolvedValue({}),
      on: vi.fn(),
      close: vi.fn().mockResolvedValue(undefined),
      ...overrides,
    });
    const connectionWith = (channel: unknown, overrides: Record<string, unknown> = {}) => ({
      createChannel: vi.fn().mockResolvedValue(channel),
      on: vi.fn(),
      close: vi.fn().mockResolvedValue(undefined),
      ...overrides,
    });

    const originalRabbitUrl = process.env['RABBITMQ_URL'];

    beforeEach(() => {
      vi.useFakeTimers();
      vi.clearAllMocks();
    });

    afterEach(async () => {
      await adapter.onModuleDestroy();
      vi.useRealTimers();
      if (originalRabbitUrl === undefined) {
        delete process.env['RABBITMQ_URL'];
      } else {
        process.env['RABBITMQ_URL'] = originalRabbitUrl;
      }
    });

    it('uses checkQueue and recovers connection after initial failure', async () => {
      process.env['RABBITMQ_URL'] = 'amqp://guest:guest@localhost:5672';
      const channel = {
        assertQueue: vi.fn(),
        checkQueue: vi.fn().mockResolvedValue({}),
        consume: vi.fn().mockResolvedValue({}),
        on: vi.fn(),
        close: vi.fn().mockResolvedValue(undefined),
      };
      const conn = {
        createChannel: vi.fn().mockResolvedValue(channel),
        on: vi.fn(),
        close: vi.fn().mockResolvedValue(undefined),
      };
      vi.mocked(amqp.connect)
        .mockRejectedValueOnce(new Error('ECONNREFUSED'))
        .mockResolvedValueOnce(conn as unknown as amqp.ChannelModel);

      await adapter.onModuleInit();
      expect(adapter.getHealthStatus()).toBe('disconnected');

      await vi.advanceTimersByTimeAsync(1500);
      expect(channel.checkQueue).toHaveBeenCalledWith('analytics.profile-mapping.queue');
      expect(channel.checkQueue).toHaveBeenCalledWith('analytics.clicks.queue');
      expect(channel.assertQueue).not.toHaveBeenCalled();
      expect(adapter.getHealthStatus()).toBe('connected');
    });
    it('closes the leaked connection when createChannel fails before scheduling the reconnect', async () => {
      process.env['RABBITMQ_URL'] = 'amqp://guest:guest@localhost:5672';
      const brokenConn = connectionWith(undefined, {
        createChannel: vi.fn().mockRejectedValue(new Error('channel open failed')),
      });
      const healthyConn = connectionWith(channelWith());
      vi.mocked(amqp.connect)
        .mockResolvedValueOnce(brokenConn as unknown as amqp.ChannelModel)
        .mockResolvedValueOnce(healthyConn as unknown as amqp.ChannelModel);

      await adapter.onModuleInit();

      expect(brokenConn.close).toHaveBeenCalledTimes(1);
      expect(adapter.getHealthStatus()).toBe('disconnected');

      await vi.advanceTimersByTimeAsync(1500);
      expect(adapter.getHealthStatus()).toBe('connected');
    });

    it('closes channel and connection when checkQueue fails before the retry', async () => {
      process.env['RABBITMQ_URL'] = 'amqp://guest:guest@localhost:5672';
      const brokenChannel = channelWith({ checkQueue: vi.fn().mockRejectedValue(new Error('NOT_FOUND')) });
      const brokenConn = connectionWith(brokenChannel);
      vi.mocked(amqp.connect).mockResolvedValueOnce(brokenConn as unknown as amqp.ChannelModel);

      await adapter.onModuleInit();

      expect(brokenChannel.close).toHaveBeenCalledTimes(1);
      expect(brokenConn.close).toHaveBeenCalledTimes(1);
      expect(adapter.getHealthStatus()).toBe('disconnected');
    });

    it('doubles the reconnect delay on every failed attempt (1s, 2s, 4s)', async () => {
      process.env['RABBITMQ_URL'] = 'amqp://guest:guest@localhost:5672';
      vi.mocked(amqp.connect).mockRejectedValue(new Error('ECONNREFUSED'));

      await adapter.onModuleInit();
      expect(amqp.connect).toHaveBeenCalledTimes(1);

      await vi.advanceTimersByTimeAsync(999);
      expect(amqp.connect).toHaveBeenCalledTimes(1);
      await vi.advanceTimersByTimeAsync(1);
      expect(amqp.connect).toHaveBeenCalledTimes(2);

      await vi.advanceTimersByTimeAsync(1999);
      expect(amqp.connect).toHaveBeenCalledTimes(2);
      await vi.advanceTimersByTimeAsync(1);
      expect(amqp.connect).toHaveBeenCalledTimes(3);

      await vi.advanceTimersByTimeAsync(3999);
      expect(amqp.connect).toHaveBeenCalledTimes(3);
      await vi.advanceTimersByTimeAsync(1);
      expect(amqp.connect).toHaveBeenCalledTimes(4);
      expect(adapter.getHealthStatus()).toBe('disconnected');
    });

    it('stays disabled and never connects without RABBITMQ_URL', async () => {
      delete process.env['RABBITMQ_URL'];

      await adapter.onModuleInit();

      expect(adapter.getHealthStatus()).toBe('disabled');
      expect(amqp.connect).not.toHaveBeenCalled();
    });
  });
});
