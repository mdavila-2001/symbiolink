import { Inject, Injectable } from '@nestjs/common';
import {
  EVENT_PUBLISHER,
  type EventPublisher,
} from '../../domain/ports/event-publisher.port.js';
import {
  OUTBOX_REPOSITORY,
  type OutboxRepository,
} from '../../domain/ports/outbox-repository.port.js';

const DEFAULT_BATCH_LIMIT = 50;

@Injectable()
export class RelayOutboxEventsUseCase {
  public constructor(
    @Inject(OUTBOX_REPOSITORY)
    private readonly outboxRepository: OutboxRepository,
    @Inject(EVENT_PUBLISHER)
    private readonly eventPublisher: EventPublisher,
  ) {}

  public async execute(limit: number = DEFAULT_BATCH_LIMIT): Promise<number> {
    const pending = await this.outboxRepository.findPending(limit);
    let publishedCount = 0;

    for (const event of pending) {
      await this.eventPublisher.publish(event);
      await this.outboxRepository.markPublished(event.eventId, new Date());
      publishedCount += 1;
    }

    return publishedCount;
  }
}
