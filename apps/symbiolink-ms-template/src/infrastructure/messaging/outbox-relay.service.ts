import {
  Inject,
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { RelayOutboxEventsUseCase } from '../../application/use-cases/relay-outbox-events.use-case.js';
import {
  TEMPLATE_CONFIG,
  type TemplateConfig,
} from '../../config/template.config.js';

@Injectable()
export class OutboxRelayService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(OutboxRelayService.name);
  private timer?: ReturnType<typeof setInterval>;
  private isRunning = false;

  public constructor(
    @Inject(TEMPLATE_CONFIG)
    private readonly config: TemplateConfig,
    private readonly relayUseCase: RelayOutboxEventsUseCase,
  ) {}

  public onModuleInit(): void {
    if (this.config.outboxPollIntervalMs <= 0) {
      return;
    }
    this.timer = setInterval(() => {
      void this.tick();
    }, this.config.outboxPollIntervalMs);
    this.timer.unref();
  }

  public onModuleDestroy(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = undefined;
    }
  }

  public async tick(): Promise<void> {
    if (this.isRunning) {
      return;
    }
    this.isRunning = true;
    try {
      await this.relayUseCase.execute();
    } catch (error: unknown) {
      const detail =
        error instanceof Error ? error.message : 'Unknown outbox relay error';
      this.logger.warn(`Outbox relay cycle skipped: ${detail}`);
    } finally {
      this.isRunning = false;
    }
  }
}
