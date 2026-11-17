import {
  MAX_REFERRER_LENGTH,
  MAX_USERNAME_LENGTH,
  assertValidUuid,
  normalizeOptionalText,
} from '../../domain/models/analytics.model.js';
import type { AnalyticsRepository } from '../../domain/ports/analytics-repository.port.js';
import type { VisitBeaconDto } from '../dto/analytics.dto.js';

export class RecordVisitUseCase {
  public constructor(private readonly repository: AnalyticsRepository) {}

  public async execute(dto: VisitBeaconDto): Promise<{ status: string }> {
    const profileId = assertValidUuid(dto?.profileId, 'profileId');
    const referrer = normalizeOptionalText(dto.referrer, MAX_REFERRER_LENGTH, 'referrer');
    normalizeOptionalText(dto.username, MAX_USERNAME_LENGTH, 'username');
    // shortcut: DT-01 persists visits synchronously until analytics.visits.queue async ingestion lands
    await this.repository.persistVisit(profileId, referrer);
    return { status: 'QUEUED' };
  }
}
