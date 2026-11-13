import { describe, it, expect, vi, beforeEach } from 'vitest';
import { AmqpConsumerService } from './amqp-consumer.service.js';
import type { AnalyticsService } from './analytics.service.js';
import type * as amqp from 'amqplib';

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
});
