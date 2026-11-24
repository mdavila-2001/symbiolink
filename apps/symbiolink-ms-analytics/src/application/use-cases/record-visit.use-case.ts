import { randomUUID } from 'node:crypto';
import {
  MAX_REFERRER_LENGTH,
  MAX_USERNAME_LENGTH,
  assertValidUuid,
  normalizeOptionalText,
} from '../../domain/models/analytics.model.js';
import type { VisitEventPublisher } from '../../domain/ports/visit-event-publisher.port.js';
import type { VisitBeaconDto } from '../dto/analytics.dto.js';

export class RecordVisitUseCase {
  public constructor(private readonly publisher: VisitEventPublisher) {}

  public async execute(dto: VisitBeaconDto): Promise<{ status: string }> {
    const profileId = assertValidUuid(dto?.profileId, 'profileId');
    const referrer = normalizeOptionalText(dto.referrer, MAX_REFERRER_LENGTH, 'referrer');
    const username = normalizeOptionalText(dto.username, MAX_USERNAME_LENGTH, 'username');
    await this.publisher.publishProfileVisited({
      eventId: randomUUID(),
      profileId,
      username,
      referrer,
      occurredAt: new Date().toISOString(),
    });
    return { status: 'QUEUED' };
  }
}
