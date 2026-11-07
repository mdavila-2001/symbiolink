import type { OutboxEvent } from '../models/outbox-event.model.js';

export const OUTBOX_REPOSITORY = Symbol('OUTBOX_REPOSITORY');

export interface OutboxRepository {
  save(event: OutboxEvent): Promise<void>;
  findPending(limit: number): Promise<readonly OutboxEvent[]>;
  markPublished(eventId: string, publishedAt: Date): Promise<void>;
}
