import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { AmqpConsumerService } from './amqp-consumer.service.js';
import type { AnalyticsService } from './analytics.service.js';
import * as amqp from 'amqplib';

vi.mock('amqplib', () => ({
  connect: vi.fn(),
}));

describe('AmqpConsumerService', () => {
  let service: AmqpConsumerService;
  let mockClient: {
    query: ReturnType<typeof vi.fn>;
    release: ReturnType<typeof vi.fn>;
  };
  let mockPool: {
    connect: ReturnType<typeof vi.fn>;
    query: ReturnType<typeof vi.fn>;
  };
  let mockAnalyticsService: {
    saveMapping: ReturnType<typeof vi.fn>;
    recordClick: ReturnType<typeof vi.fn>;
  };
  let mockChannel: {
    ack: ReturnType<typeof vi.fn>;
    nack: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    mockClient = {
      query: vi.fn().mockImplementation((sql: string) => {
        if (sql.includes('inbox_events')) return Promise.resolve({ rowCount: 1 });
        return Promise.resolve({ rows: [] });
      }),
      release: vi.fn(),
    };
    mockPool = {
      connect: vi.fn().mockResolvedValue(mockClient),
      query: vi.fn().mockResolvedValue({ rowCount: 1 }),
    };
    mockAnalyticsService = {
      saveMapping: vi.fn().mockResolvedValue(undefined),
      recordClick: vi.fn().mockResolvedValue(undefined),
    };
    mockChannel = {
      ack: vi.fn(),
      nack: vi.fn(),
    };
    service = new AmqpConsumerService(
      mockPool as unknown as import('pg').Pool,
      mockAnalyticsService as unknown as AnalyticsService,
    );
  });

  it('processes profile.created event inside an AMQP envelope', async () => {
    const envelope = {
      eventId: '11111111-1111-4111-8111-111111111111',
      eventType: 'profile.created',
      payload: {
        profileId: '22222222-2222-4222-8222-222222222222',
        accountId: '33333333-3333-4333-8333-333333333333',
        username: 'alice',
      },
    };
    const msg = {
      content: Buffer.from(JSON.stringify(envelope)),
    } as amqp.ConsumeMessage;

    // invoke private handler via any cast
    await (service as any).handleProfileMappingMessage(mockChannel, msg);

    expect(mockClient.query).toHaveBeenCalledWith('BEGIN');
    expect(mockClient.query).toHaveBeenCalledWith(
      expect.stringContaining('analytics_infra.inbox_events'),
      [envelope.eventId, 'profile.created'],
    );
    expect(mockAnalyticsService.saveMapping).toHaveBeenCalledWith(
      {
        profileId: '22222222-2222-4222-8222-222222222222',
        accountId: '33333333-3333-4333-8333-333333333333',
        username: 'alice',
      },
      mockClient,
    );
    expect(mockClient.query).toHaveBeenCalledWith('COMMIT');
    expect(mockClient.release).toHaveBeenCalled();
    expect(mockChannel.ack).toHaveBeenCalledWith(msg);
  });

  it('ignores duplicate eventId and acks message without reprocessing', async () => {
    mockClient.query.mockImplementation((sql: string) => {
      if (sql.includes('inbox_events')) return Promise.resolve({ rowCount: 0 });
      return Promise.resolve({ rows: [] });
    });
    const envelope = {
      eventId: '11111111-1111-4111-8111-111111111111',
      eventType: 'profile.created',
      payload: {
        profileId: '22222222-2222-4222-8222-222222222222',
        accountId: '33333333-3333-4333-8333-333333333333',
        username: 'alice',
      },
    };
    const msg = {
      content: Buffer.from(JSON.stringify(envelope)),
    } as amqp.ConsumeMessage;

    await (service as any).handleProfileMappingMessage(mockChannel, msg);

    expect(mockAnalyticsService.saveMapping).not.toHaveBeenCalled();
    expect(mockChannel.ack).toHaveBeenCalledWith(msg);
  });

  it('processes analytics.link.clicked event with flat payload', async () => {
    const flatEvent = {
      eventId: '44444444-4444-4444-4444-444444444444',
      linkId: '55555555-5555-5555-5555-555555555555',
      profileId: '66666666-6666-6666-6666-666666666666',
      referrer: 'https://twitter.com',
    };
    const msg = {
      content: Buffer.from(JSON.stringify(flatEvent)),
    } as amqp.ConsumeMessage;

    await (service as any).handleClickMessage(mockChannel, msg);

    expect(mockAnalyticsService.recordClick).toHaveBeenCalledWith(
      {
        linkId: flatEvent.linkId,
        profileId: flatEvent.profileId,
        referrer: flatEvent.referrer,
      },
      mockClient,
    );
    expect(mockClient.query).toHaveBeenCalledWith('COMMIT');
    expect(mockChannel.ack).toHaveBeenCalledWith(msg);
  });

  it('rolls back inbox insert and nacks when business write fails', async () => {
    mockAnalyticsService.recordClick.mockRejectedValueOnce(new Error('DB write failure'));
    const flatEvent = {
      eventId: '77777777-7777-4777-8777-777777777777',
      linkId: '55555555-5555-5555-5555-555555555555',
      profileId: '66666666-6666-6666-6666-666666666666',
    };
    const msg = {
      content: Buffer.from(JSON.stringify(flatEvent)),
    } as amqp.ConsumeMessage;

    await (service as any).handleClickMessage(mockChannel, msg);

    expect(mockClient.query).toHaveBeenCalledWith('BEGIN');
    expect(mockClient.query).toHaveBeenCalledWith('ROLLBACK');
    expect(mockClient.query).not.toHaveBeenCalledWith('COMMIT');
    expect(mockClient.release).toHaveBeenCalled();
    expect(mockChannel.ack).not.toHaveBeenCalled();
    expect(mockChannel.nack).toHaveBeenCalledWith(msg, false, false);
  });

  it('nacks malformed json messages to dead letter queue', async () => {
    const msg = {
      content: Buffer.from('invalid-json{{{'),
    } as amqp.ConsumeMessage;

    await (service as any).handleClickMessage(mockChannel, msg);

    expect(mockChannel.nack).toHaveBeenCalledWith(msg, false, false);
  });

  describe('queue verification, reconnect backoff, and health state', () => {
    const originalRabbitUrl = process.env['RABBITMQ_URL'];

    beforeEach(() => {
      vi.useFakeTimers();
      vi.clearAllMocks();
    });

    afterEach(async () => {
      await service.onModuleDestroy?.();
      vi.useRealTimers();
      if (originalRabbitUrl === undefined) {
        delete process.env['RABBITMQ_URL'];
      } else {
        process.env['RABBITMQ_URL'] = originalRabbitUrl;
      }
    });

    it('uses checkQueue instead of assertQueue when connecting to RabbitMQ', async () => {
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
      vi.mocked(amqp.connect).mockResolvedValueOnce(conn as unknown as amqp.ChannelModel);

      await service.onModuleInit();

      expect(channel.checkQueue).toHaveBeenCalledWith('analytics.profile-mapping.queue');
      expect(channel.checkQueue).toHaveBeenCalledWith('analytics.clicks.queue');
      expect(channel.assertQueue).not.toHaveBeenCalled();
      expect((service as any).getHealthStatus()).toBe('connected');
    });

    it('reports disconnected and retries with backoff when RabbitMQ fails on startup', async () => {
      process.env['RABBITMQ_URL'] = 'amqp://guest:guest@localhost:5672';
      const channel = {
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

      await service.onModuleInit();
      expect((service as any).getHealthStatus()).toBe('disconnected');
      expect(amqp.connect).toHaveBeenCalledTimes(1);

      await vi.advanceTimersByTimeAsync(1500);

      expect(amqp.connect).toHaveBeenCalledTimes(2);
      expect((service as any).getHealthStatus()).toBe('connected');
    });

    it('closes leaked connection when createChannel fails before scheduling reconnect', async () => {
      process.env['RABBITMQ_URL'] = 'amqp://guest:guest@localhost:5672';
      const channel = {
        checkQueue: vi.fn().mockResolvedValue({}),
        consume: vi.fn().mockResolvedValue({}),
        on: vi.fn(),
        close: vi.fn().mockResolvedValue(undefined),
      };
      const brokenConn = {
        createChannel: vi.fn().mockRejectedValue(new Error('channel open failed')),
        on: vi.fn(),
        close: vi.fn().mockResolvedValue(undefined),
      };
      const healthyConn = {
        createChannel: vi.fn().mockResolvedValue(channel),
        on: vi.fn(),
        close: vi.fn().mockResolvedValue(undefined),
      };
      vi.mocked(amqp.connect)
        .mockResolvedValueOnce(brokenConn as unknown as amqp.ChannelModel)
        .mockResolvedValueOnce(healthyConn as unknown as amqp.ChannelModel);

      await service.onModuleInit();

      expect(brokenConn.close).toHaveBeenCalledTimes(1);
      expect((service as any).getHealthStatus()).toBe('disconnected');

      await vi.advanceTimersByTimeAsync(1500);
      expect((service as any).getHealthStatus()).toBe('connected');
    });

    it('closes channel and connection when checkQueue fails before retry', async () => {
      process.env['RABBITMQ_URL'] = 'amqp://guest:guest@localhost:5672';
      const brokenChannel = {
        checkQueue: vi.fn().mockRejectedValue(new Error('NOT_FOUND')),
        consume: vi.fn(),
        on: vi.fn(),
        close: vi.fn().mockResolvedValue(undefined),
      };
      const brokenConn = {
        createChannel: vi.fn().mockResolvedValue(brokenChannel),
        on: vi.fn(),
        close: vi.fn().mockResolvedValue(undefined),
      };
      vi.mocked(amqp.connect).mockResolvedValueOnce(
        brokenConn as unknown as amqp.ChannelModel,
      );

      await service.onModuleInit();

      expect(brokenChannel.close).toHaveBeenCalledTimes(1);
      expect(brokenConn.close).toHaveBeenCalledTimes(1);
      expect((service as any).getHealthStatus()).toBe('disconnected');
    });
  });
});
