import type {
  AccountAnalyticsEntitlements,
  ClickTargetType,
  DailyLinkClickRow,
  DailyVisitRow,
  ProfileVisitRecord,
  UtcDateRange,
} from '../models/analytics.model.js';

export const ANALYTICS_REPOSITORY = Symbol('ANALYTICS_REPOSITORY');
export const INBOX_TRANSACTION_EXECUTOR = Symbol('INBOX_TRANSACTION_EXECUTOR');

export interface TransactionSession {
  readonly __opaqueSession?: true;
}

export interface LinkClickRecord {
  readonly linkId: string;
  readonly profileId: string;
  readonly targetType?: ClickTargetType;
  readonly referrer?: string;
}

export interface ProfileMappingRecord {
  readonly profileId: string;
  readonly accountId: string;
  readonly username: string;
}

export interface ProfileTotalMetrics {
  readonly todayVisits: number;
  readonly totalVisits: number;
}

export interface LinkTotalMetric {
  readonly linkId: string;
  readonly targetType: ClickTargetType;
  readonly todayClicks: number;
  readonly totalClicks: number;
}

export interface LinkMetricsSummary {
  readonly todayClicks: number;
  readonly totalClicks: number;
  readonly standardLinkClicks?: number;
  readonly socialLinkClicks?: number;
  readonly links: readonly LinkTotalMetric[];
}

export interface AnalyticsRepository {
  persistVisit(visit: ProfileVisitRecord, session?: TransactionSession): Promise<void>;
  persistClick(click: LinkClickRecord, session?: TransactionSession): Promise<void>;
  saveProfileMapping(mapping: ProfileMappingRecord, session?: TransactionSession): Promise<void>;
  upsertAccountEntitlements(
    entitlements: AccountAnalyticsEntitlements,
    session?: TransactionSession,
  ): Promise<void>;
  hasAdvancedAnalytics(accountId: string): Promise<boolean>;
  findAccountIdForProfile(profileId: string): Promise<string | undefined>;
  fetchProfileTotals(profileId: string): Promise<ProfileTotalMetrics>;
  fetchLinkMetricsSummary(profileId: string): Promise<LinkMetricsSummary>;
  fetchDailyProfileVisits(
    profileId: string,
    range: UtcDateRange,
  ): Promise<readonly DailyVisitRow[]>;
  fetchDailyLinkClicks(
    profileId: string,
    range: UtcDateRange,
  ): Promise<readonly DailyLinkClickRow[]>;
}

export interface InboxTransactionExecutor {
  runIdempotently(
    eventId: string | undefined,
    eventType: string,
    work: (session: TransactionSession) => Promise<void>,
  ): Promise<boolean>;
}
