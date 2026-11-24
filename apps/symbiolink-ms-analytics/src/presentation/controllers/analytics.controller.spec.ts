import { HttpStatus } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import type { GetDashboardUseCase } from '../../application/use-cases/get-dashboard.use-case.js';
import type { RecordVisitUseCase } from '../../application/use-cases/record-visit.use-case.js';
import type { AmqpConsumerAdapter } from '../../infrastructure/messaging/amqp-consumer.adapter.js';
import { AnalyticsController } from './analytics.controller.js';

describe('AnalyticsController', () => {
  it('returns 200 ok or 503 degraded matching consumer health status', () => {
    const consumer = { getHealthStatus: vi.fn().mockReturnValue('connected') };
    const controller = new AnalyticsController(
      {} as RecordVisitUseCase,
      {} as GetDashboardUseCase,
      consumer as unknown as AmqpConsumerAdapter,
    );
    const res = { status: vi.fn() };

    expect(controller.getHealth(res as any)).toEqual({ status: 'ok', consumer: 'connected' });
    expect(res.status).toHaveBeenCalledWith(HttpStatus.OK);

    consumer.getHealthStatus.mockReturnValue('disconnected');
    expect(controller.getHealth(res as any)).toEqual({
      status: 'degraded',
      consumer: 'disconnected',
    });
    expect(res.status).toHaveBeenCalledWith(HttpStatus.SERVICE_UNAVAILABLE);
  });

  it('reports ok when the AMQP consumer is disabled (no RABBITMQ_URL) or not wired at all', () => {
    const res = { status: vi.fn() };
    const disabled = { getHealthStatus: vi.fn().mockReturnValue('disabled') };
    const withDisabledConsumer = new AnalyticsController(
      {} as RecordVisitUseCase,
      {} as GetDashboardUseCase,
      disabled as unknown as AmqpConsumerAdapter,
    );
    const withoutConsumer = new AnalyticsController(
      {} as RecordVisitUseCase,
      {} as GetDashboardUseCase,
    );

    expect(withDisabledConsumer.getHealth(res as any)).toEqual({ status: 'ok', consumer: 'disabled' });
    expect(withoutConsumer.getHealth(res as any)).toEqual({ status: 'ok', consumer: 'disabled' });
    expect(res.status).toHaveBeenNthCalledWith(1, HttpStatus.OK);
    expect(res.status).toHaveBeenNthCalledWith(2, HttpStatus.OK);
  });

  it('forwards optional from and to query parameters to GetDashboardUseCase', async () => {
    const getDashboard = { execute: vi.fn().mockResolvedValue({ profileId: 'p1' }) };
    const controller = new AnalyticsController(
      {} as RecordVisitUseCase,
      getDashboard as unknown as GetDashboardUseCase,
    );

    await controller.getDashboard('p1', 'acc-1', '2026-11-01', '2026-11-07');

    expect(getDashboard.execute).toHaveBeenCalledWith({
      profileId: 'p1',
      accountId: 'acc-1',
      from: '2026-11-01',
      to: '2026-11-07',
    });
  });
});
