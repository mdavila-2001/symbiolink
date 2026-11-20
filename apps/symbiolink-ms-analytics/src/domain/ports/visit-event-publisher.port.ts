import type { ProfileVisitedEvent } from '../models/analytics.model.js';

export const VISIT_EVENT_PUBLISHER = Symbol('VISIT_EVENT_PUBLISHER');

export interface VisitEventPublisher {
  publishProfileVisited(event: ProfileVisitedEvent): Promise<void>;
}
