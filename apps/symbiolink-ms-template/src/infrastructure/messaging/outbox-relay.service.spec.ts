import type { RelayOutboxEventsUseCase } from '../../application/use-cases/relay-outbox-events.use-case.js';
import type { TemplateConfig } from '../../config/template.config.js';
import { OutboxRelayService } from './outbox-relay.service.js';

describe('OutboxRelayService', () => {
  const baseConfig: TemplateConfig = {
    port: 3001,
    mongoUri: 'mongodb://localhost:27017/symbiolink_template_db',
    mongoDbName: 'symbiolink_template_db',
    rabbitmqUrl: 'amqp://localhost:5672',
    rabbitmqExchange: 'symbiolink.events.topic',
    outboxPollIntervalMs: 50,
  };

  it('prevents overlapping tick() executions when a previous cycle is still running', async () => {
    let resolveFirst!: (value: number) => void;
    const executeMock = vi.fn().mockImplementation(
      () =>
        new Promise<number>((resolve) => {
          resolveFirst = resolve;
        }),
    );

    const service = new OutboxRelayService(baseConfig, {
      execute: executeMock,
    } as unknown as RelayOutboxEventsUseCase);

    const firstTick = service.tick();
    const overlappingTick = service.tick();

    expect(executeMock).toHaveBeenCalledTimes(1);
    resolveFirst(1);
    await Promise.all([firstTick, overlappingTick]);
  });

  it('catches and logs errors thrown by RelayOutboxEventsUseCase and releases the lock for subsequent ticks', async () => {
    const executeMock = vi
      .fn()
      .mockRejectedValueOnce(new Error('AMQP broker unreachable'))
      .mockResolvedValueOnce(2);

    const service = new OutboxRelayService(baseConfig, {
      execute: executeMock,
    } as unknown as RelayOutboxEventsUseCase);

    await expect(service.tick()).resolves.toBeUndefined();
    await expect(service.tick()).resolves.toBeUndefined();
    expect(executeMock).toHaveBeenCalledTimes(2);
  });

  it('starts interval timer on onModuleInit (when outboxPollIntervalMs > 0) and clears it on onModuleDestroy', () => {
    vi.useFakeTimers();
    try {
      const executeMock = vi.fn().mockResolvedValue(0);
      const service = new OutboxRelayService(baseConfig, {
        execute: executeMock,
      } as unknown as RelayOutboxEventsUseCase);

      service.onModuleInit();
      vi.advanceTimersByTime(60);
      expect(executeMock).toHaveBeenCalledTimes(1);

      service.onModuleDestroy();
      vi.advanceTimersByTime(200);
      expect(executeMock).toHaveBeenCalledTimes(1);

      const disabledService = new OutboxRelayService(
        { ...baseConfig, outboxPollIntervalMs: 0 },
        { execute: executeMock } as unknown as RelayOutboxEventsUseCase,
      );
      disabledService.onModuleInit();
      disabledService.onModuleDestroy();
    } finally {
      vi.useRealTimers();
    }
  });
});
