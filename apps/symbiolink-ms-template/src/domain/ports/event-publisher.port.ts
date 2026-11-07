import type { OutboxEvent } from '../models/outbox-event.model.js';

export const EVENT_PUBLISHER = Symbol('EVENT_PUBLISHER');

export interface EventPublisher {
  publish(event: OutboxEvent): Promise<void>;
}
