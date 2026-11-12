import { describe, it, expect, vi, beforeEach } from 'vitest';
import { AmqpConsumerService } from './amqp-consumer.service.js';
import type { AnalyticsService } from './analytics.service.js';
import type * as amqp from 'amqplib';

describe('AmqpConsumerService', () => {
  let service: AmqpConsumerService;
  let mockPool: { query: ReturnType<typeof vi.fn> };
  let mockAnalyticsService: {
    saveMapping: ReturnType<typeof vi.fn>;
    recordClick: ReturnType<typeof vi.fn>;
  };
  let mockChannel: {
    ack: ReturnType<typeof vi.fn>;
    nack: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    mockPool = {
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

    expect(mockPool.query).toHaveBeenCalledWith(
      expect.stringContaining('analytics_infra.inbox_events'),
      [envelope.eventId, 'profile.created'],
    );
    expect(mockAnalyticsService.saveMapping).toHaveBeenCalledWith(
      '22222222-2222-4222-8222-222222222222',
      '33333333-3333-4333-8333-333333333333',
      'alice',
    );
    expect(mockChannel.ack).toHaveBeenCalledWith(msg);
  });

  it('ignores duplicate eventId and acks message without reprocessing', async () => {
    mockPool.query.mockResolvedValueOnce({ rowCount: 0 }); // duplicate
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
      flatEvent.linkId,
      flatEvent.profileId,
      flatEvent.referrer,
    );
    expect(mockChannel.ack).toHaveBeenCalledWith(msg);
  });

  it('nacks malformed json messages to dead letter queue', async () => {
    const msg = {
      content: Buffer.from('invalid-json{{{'),
    } as amqp.ConsumeMessage;

    await (service as any).handleClickMessage(mockChannel, msg);

    expect(mockChannel.nack).toHaveBeenCalledWith(msg, false, false);
  });
});
