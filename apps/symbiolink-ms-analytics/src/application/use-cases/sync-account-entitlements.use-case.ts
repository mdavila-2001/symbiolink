import { AnalyticsValidationException } from '../../domain/exceptions/analytics-domain.exception.js';
import { assertValidUuid } from '../../domain/models/analytics.model.js';
import type {
  AnalyticsRepository,
  TransactionSession,
} from '../../domain/ports/analytics-repository.port.js';

export interface SyncAccountEntitlementsPayload {
  readonly accountId: string;
  readonly planCode: string;
  readonly advancedAnalytics: boolean;
  readonly version: number;
}

const MAX_PLAN_CODE_LENGTH = 32;

export class SyncAccountEntitlementsUseCase {
  public constructor(private readonly repository: AnalyticsRepository) {}

  public async execute(
    payload: SyncAccountEntitlementsPayload,
    session?: TransactionSession,
  ): Promise<void> {
    const accountId = assertValidUuid(payload.accountId, 'accountId');
    const planCode = parsePlanCode(payload.planCode);
    const version = parseVersion(payload.version);
    await this.repository.upsertAccountEntitlements(
      {
        accountId,
        planCode,
        advancedAnalytics: Boolean(payload.advancedAnalytics),
        version,
      },
      session,
    );
  }
}

function parsePlanCode(raw: string): string {
  const normalized = typeof raw === 'string' ? raw.trim().toUpperCase() : '';
  if (!normalized || normalized.length > MAX_PLAN_CODE_LENGTH) {
    throw new AnalyticsValidationException('Invalid planCode in entitlements event.');
  }
  return normalized;
}

function parseVersion(raw: number): number {
  if (!Number.isInteger(raw) || raw < 0) {
    throw new AnalyticsValidationException('Entitlements version must be a non-negative integer.');
  }
  return raw;
}
