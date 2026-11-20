import {
  MAX_REFERRER_LENGTH,
  assertValidUuid,
  normalizeOptionalText,
} from '../../domain/models/analytics.model.js';
import type {
  AnalyticsRepository,
  TransactionSession,
} from '../../domain/ports/analytics-repository.port.js';

export interface ConsumeVisitPayload {
  readonly profileId: string;
  readonly referrer?: string;
}

export class ConsumeVisitEventUseCase {
  public constructor(private readonly repository: AnalyticsRepository) {}

  public async execute(
    payload: ConsumeVisitPayload,
    session?: TransactionSession,
  ): Promise<void> {
    const profileId = assertValidUuid(payload.profileId, 'profileId');
    const referrer = normalizeOptionalText(payload.referrer, MAX_REFERRER_LENGTH, 'referrer');
    await this.repository.persistVisit({ profileId, referrer }, session);
  }
}
