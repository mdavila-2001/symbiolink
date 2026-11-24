import {
  AnalyticsPeriodRestrictedException,
  AnalyticsUnauthenticatedException,
  ProfileAccessDeniedException,
} from '../../domain/exceptions/analytics-domain.exception.js';
import {
  UtcDateRange,
  assertValidUuid,
  buildPeriodMetrics,
} from '../../domain/models/analytics.model.js';
import type { AnalyticsRepository } from '../../domain/ports/analytics-repository.port.js';
import type { DashboardQuery, DashboardResponse } from '../dto/analytics.dto.js';

export class GetDashboardUseCase {
  public constructor(private readonly repository: AnalyticsRepository) {}

  public async execute(query: DashboardQuery, now: Date = new Date()): Promise<DashboardResponse> {
    const profileId = assertValidUuid(query.profileId, 'profileId');
    const range = UtcDateRange.resolve(query.from, query.to, now);
    const accountId = requireAccountId(query.accountId);
    await this.assertOwnership(profileId, accountId);
    await this.assertPlanAllowsRange(accountId, range, now);

    const [profileTotals, linkSummary, dailyVisits, dailyClicks] = await Promise.all([
      this.repository.fetchProfileTotals(profileId),
      this.repository.fetchLinkMetricsSummary(profileId),
      this.repository.fetchDailyProfileVisits(profileId, range),
      this.repository.fetchDailyLinkClicks(profileId, range),
    ]);
    const periodMetrics = buildPeriodMetrics(range, dailyVisits, dailyClicks);
    const standardLinkClicks =
      linkSummary.standardLinkClicks ??
      linkSummary.links
        .filter((item) => item.targetType !== 'SOCIAL')
        .reduce((sum, item) => sum + item.totalClicks, 0);
    const socialLinkClicks =
      linkSummary.socialLinkClicks ??
      linkSummary.links
        .filter((item) => item.targetType === 'SOCIAL')
        .reduce((sum, item) => sum + item.totalClicks, 0);

    return {
      profileId,
      todayVisits: profileTotals.todayVisits,
      totalVisits: profileTotals.totalVisits,
      todayClicks: linkSummary.todayClicks,
      totalClicks: linkSummary.totalClicks,
      standardLinkClicks,
      socialLinkClicks,
      links: linkSummary.links,
      period: periodMetrics.period,
      dailySeries: periodMetrics.dailySeries,
      topLinks: periodMetrics.topLinks,
    };
  }

  private async assertOwnership(profileId: string, accountId: string): Promise<void> {
    const ownerAccountId = await this.repository.findAccountIdForProfile(profileId);
    if (!ownerAccountId || ownerAccountId !== accountId) {
      throw new ProfileAccessDeniedException();
    }
  }

  private async assertPlanAllowsRange(
    accountId: string,
    range: UtcDateRange,
    now: Date,
  ): Promise<void> {
    if (range.isAllowedForBasicPlan(now)) {
      return;
    }
    const advanced = await this.repository.hasAdvancedAnalytics(accountId);
    if (!advanced) {
      throw new AnalyticsPeriodRestrictedException();
    }
  }
}

function requireAccountId(accountId?: string): string {
  if (!accountId || accountId.trim().length === 0) {
    throw new AnalyticsUnauthenticatedException();
  }
  return accountId.trim();
}
