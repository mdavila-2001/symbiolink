import { describe, it, expect, vi } from 'vitest';
import { HttpStatus } from '@nestjs/common';
import { AnalyticsController } from './analytics.controller.js';
import type { AnalyticsService } from './analytics.service.js';
import type { AmqpConsumerService } from './amqp-consumer.service.js';

describe('AnalyticsController', () => {
  it('returns 200 ok when AMQP consumer is connected', () => {
    const consumer = { getHealthStatus: vi.fn().mockReturnValue('connected') };
    const controller = new AnalyticsController(
      {} as AnalyticsService,
      consumer as unknown as AmqpConsumerService,
    );
    const res = { status: vi.fn() };

    const body = controller.getHealth(res as any);

    expect(res.status).toHaveBeenCalledWith(HttpStatus.OK);
    expect(body).toEqual({ status: 'ok', consumer: 'connected' });
  });

  it('returns 503 degraded when AMQP consumer is disconnected', () => {
    const consumer = { getHealthStatus: vi.fn().mockReturnValue('disconnected') };
    const controller = new AnalyticsController(
      {} as AnalyticsService,
      consumer as unknown as AmqpConsumerService,
    );
    const res = { status: vi.fn() };

    const body = controller.getHealth(res as any);

    expect(res.status).toHaveBeenCalledWith(HttpStatus.SERVICE_UNAVAILABLE);
    expect(body).toEqual({ status: 'degraded', consumer: 'disconnected' });
  });

  it('returns 200 ok when AMQP consumer is disabled (no RABBITMQ_URL)', () => {
    const consumer = { getHealthStatus: vi.fn().mockReturnValue('disabled') };
    const controller = new AnalyticsController(
      {} as AnalyticsService,
      consumer as unknown as AmqpConsumerService,
    );
    const res = { status: vi.fn() };

    const body = controller.getHealth(res as any);

    expect(res.status).toHaveBeenCalledWith(HttpStatus.OK);
    expect(body).toEqual({ status: 'ok', consumer: 'disabled' });
  });
});
