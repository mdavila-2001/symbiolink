import { Injectable } from '@nestjs/common';
import type { ProfileVisitedEvent } from '../../domain/models/analytics.model.js';
import type { VisitEventPublisher } from '../../domain/ports/visit-event-publisher.port.js';
import { AmqpConsumerAdapter } from './amqp-consumer.adapter.js';

const PROFILE_VISITED_ROUTING_KEY = 'analytics.profile.visited';

@Injectable()
export class AmqpVisitPublisherAdapter implements VisitEventPublisher {
  public constructor(private readonly broker: AmqpConsumerAdapter) {}

  public async publishProfileVisited(event: ProfileVisitedEvent): Promise<void> {
    const envelope = {
      eventId: event.eventId,
      eventType: PROFILE_VISITED_ROUTING_KEY,
      aggregateId: event.profileId,
      occurredAt: event.occurredAt,
      payload: {
        profileId: event.profileId,
        username: event.username,
        referrer: event.referrer,
      },
    };
    this.broker.publishTopicEvent(
      PROFILE_VISITED_ROUTING_KEY,
      Buffer.from(JSON.stringify(envelope), 'utf8'),
      { messageId: event.eventId, type: PROFILE_VISITED_ROUTING_KEY },
    );
  }
}
