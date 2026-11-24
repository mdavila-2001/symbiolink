import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import {
  AnalyticsPeriodRestrictedException,
  AnalyticsUnauthenticatedException,
  AnalyticsValidationException,
  ProfileAccessDeniedException,
} from '../../domain/exceptions/analytics-domain.exception.js';
import type {
  DailyLinkClickRow,
  DailyVisitRow,
} from '../../domain/models/analytics.model.js';
import type {
  AnalyticsRepository,
  TransactionSession,
} from '../../domain/ports/analytics-repository.port.js';
import type { VisitEventPublisher } from '../../domain/ports/visit-event-publisher.port.js';
import { ConsumeVisitEventUseCase } from './consume-visit-event.use-case.js';
import { GetDashboardUseCase } from './get-dashboard.use-case.js';
import { RecordVisitUseCase } from './record-visit.use-case.js';
import { SyncAccountEntitlementsUseCase } from './sync-account-entitlements.use-case.js';

const PROFILE_ID = '11111111-1111-4111-8111-111111111111';
const OWNER_ID = '22222222-2222-4222-8222-222222222222';
const OTHER_ID = '33333333-3333-4333-8333-333333333333';

describe('ms-analytics use cases', () => {
  let persistVisitMock: Mock<AnalyticsRepository['persistVisit']>;
  let upsertAccountEntitlementsMock: Mock<AnalyticsRepository['upsertAccountEntitlements']>;
  let hasAdvancedAnalyticsMock: Mock<AnalyticsRepository['hasAdvancedAnalytics']>;
  let findAccountIdForProfileMock: Mock<AnalyticsRepository['findAccountIdForProfile']>;
  let fetchProfileTotalsMock: Mock<AnalyticsRepository['fetchProfileTotals']>;
  let fetchDailyProfileVisitsMock: ReturnType<typeof vi.fn<() => Promise<readonly DailyVisitRow[]>>>;
  let fetchDailyLinkClicksMock: ReturnType<typeof vi.fn<() => Promise<readonly DailyLinkClickRow[]>>>;
  let publishProfileVisitedMock: ReturnType<typeof vi.fn<VisitEventPublisher['publishProfileVisited']>>;
  let repo: AnalyticsRepository;
  let publisher: VisitEventPublisher;
  let recordVisit: RecordVisitUseCase;
  let consumeVisit: ConsumeVisitEventUseCase;
  let syncEntitlements: SyncAccountEntitlementsUseCase;
  let getDashboard: GetDashboardUseCase;

  beforeEach(() => {
    fetchDailyProfileVisitsMock = vi.fn<() => Promise<readonly DailyVisitRow[]>>().mockResolvedValue([]);
    fetchDailyLinkClicksMock = vi.fn<() => Promise<readonly DailyLinkClickRow[]>>().mockResolvedValue([]);
    persistVisitMock = vi.fn<AnalyticsRepository['persistVisit']>().mockResolvedValue(undefined);
    upsertAccountEntitlementsMock = vi
      .fn<AnalyticsRepository['upsertAccountEntitlements']>()
      .mockResolvedValue(undefined);
    hasAdvancedAnalyticsMock = vi
      .fn<AnalyticsRepository['hasAdvancedAnalytics']>()
      .mockResolvedValue(false);
    findAccountIdForProfileMock = vi
      .fn<AnalyticsRepository['findAccountIdForProfile']>()
      .mockResolvedValue(OWNER_ID);
    fetchProfileTotalsMock = vi
      .fn<AnalyticsRepository['fetchProfileTotals']>()
      .mockResolvedValue({ todayVisits: 3, totalVisits: 10 });
    publishProfileVisitedMock = vi
      .fn<VisitEventPublisher['publishProfileVisited']>()
      .mockResolvedValue(undefined);
    repo = {
      persistVisit: persistVisitMock,
      persistClick: vi.fn().mockResolvedValue(undefined),
      saveProfileMapping: vi.fn().mockResolvedValue(undefined),
      upsertAccountEntitlements: upsertAccountEntitlementsMock,
      hasAdvancedAnalytics: hasAdvancedAnalyticsMock,
      findAccountIdForProfile: findAccountIdForProfileMock,
      fetchProfileTotals: fetchProfileTotalsMock,
      fetchLinkMetricsSummary: vi.fn().mockResolvedValue({ todayClicks: 0, totalClicks: 0, links: [] }),
      fetchDailyProfileVisits: fetchDailyProfileVisitsMock,
      fetchDailyLinkClicks: fetchDailyLinkClicksMock,
    };
    publisher = { publishProfileVisited: publishProfileVisitedMock };
    recordVisit = new RecordVisitUseCase(publisher);
    consumeVisit = new ConsumeVisitEventUseCase(repo);
    syncEntitlements = new SyncAccountEntitlementsUseCase(repo);
    getDashboard = new GetDashboardUseCase(repo);
  });

  it('rejects invalid UUID and oversized text on RecordVisitUseCase without publishing', async () => {
    await expect(recordVisit.execute({ profileId: 'bad' })).rejects.toThrow(
      AnalyticsValidationException,
    );
    await expect(
      recordVisit.execute({ profileId: PROFILE_ID, referrer: 'x'.repeat(513) }),
    ).rejects.toThrow(AnalyticsValidationException);
    await expect(
      recordVisit.execute({ profileId: PROFILE_ID, username: 'u'.repeat(65) }),
    ).rejects.toThrow(AnalyticsValidationException);
    expect(publishProfileVisitedMock).not.toHaveBeenCalled();
  });

  it('rejects a non-string referrer or username instead of coercing it', async () => {
    await expect(
      recordVisit.execute({ profileId: PROFILE_ID, referrer: 12345 as unknown as string }),
    ).rejects.toThrow(AnalyticsValidationException);
    await expect(
      recordVisit.execute({ profileId: PROFILE_ID, username: { bad: true } as unknown as string }),
    ).rejects.toThrow(AnalyticsValidationException);
    expect(publishProfileVisitedMock).not.toHaveBeenCalled();
  });

  it('publishes analytics.profile.visited asynchronously without hitting Postgres directly', async () => {
    const result = await recordVisit.execute({
      profileId: PROFILE_ID,
      referrer: null,
      username: 'valeria',
    });

    expect(result).toEqual({ status: 'QUEUED' });
    expect(persistVisitMock).not.toHaveBeenCalled();
    expect(publishProfileVisitedMock).toHaveBeenCalledWith(
      expect.objectContaining({
        profileId: PROFILE_ID,
        username: 'valeria',
        referrer: undefined,
      }),
    );
  });

  it('consumes visit events and syncs account entitlements idempotently', async () => {
    const fakeSession: TransactionSession = { __opaqueSession: true };
    await consumeVisit.execute({ profileId: PROFILE_ID, referrer: 'https://google.com' }, fakeSession);
    expect(persistVisitMock).toHaveBeenCalledWith(
      { profileId: PROFILE_ID, referrer: 'https://google.com' },
      fakeSession,
    );

    await syncEntitlements.execute(
      { accountId: OWNER_ID, planCode: 'pro', advancedAnalytics: true, version: 3 },
      fakeSession,
    );
    expect(upsertAccountEntitlementsMock).toHaveBeenCalledWith(
      { accountId: OWNER_ID, planCode: 'PRO', advancedAnalytics: true, version: 3 },
      fakeSession,
    );

    await expect(
      syncEntitlements.execute({
        accountId: OWNER_ID,
        planCode: 'PRO',
        advancedAnalytics: true,
        version: -1,
      }),
    ).rejects.toThrow(AnalyticsValidationException);
  });

  it('denies dashboard access when the profile mapping does not exist yet (anti-IDOR)', async () => {
    findAccountIdForProfileMock.mockResolvedValueOnce(undefined);

    const denied = getDashboard.execute({ profileId: PROFILE_ID, accountId: OWNER_ID });

    await expect(denied).rejects.toThrow(ProfileAccessDeniedException);
    expect(fetchProfileTotalsMock).not.toHaveBeenCalled();
  });

  it('rejects a non-UUID profileId on the dashboard before touching the repository', async () => {
    await expect(
      getDashboard.execute({ profileId: 'not-a-uuid', accountId: OWNER_ID }),
    ).rejects.toThrow(AnalyticsValidationException);
    expect(findAccountIdForProfileMock).not.toHaveBeenCalled();
  });

  it('requires accountId and rejects non-owner with ProfileAccessDeniedException', async () => {
    await expect(getDashboard.execute({ profileId: PROFILE_ID })).rejects.toThrow(
      AnalyticsUnauthenticatedException,
    );
    await expect(
      getDashboard.execute({ profileId: PROFILE_ID, accountId: OTHER_ID }),
    ).rejects.toThrow(ProfileAccessDeniedException);
  });

  it('enforces 7-day UTC window for BASICO and unlocks 30-day ranges for PRO', async () => {
    const now = new Date('2026-11-19T12:00:00.000Z');
    hasAdvancedAnalyticsMock.mockResolvedValueOnce(false);

    await expect(
      getDashboard.execute(
        { profileId: PROFILE_ID, accountId: OWNER_ID, from: '2026-11-01', to: '2026-11-19' },
        now,
      ),
    ).rejects.toThrow(AnalyticsPeriodRestrictedException);
    expect(fetchProfileTotalsMock).not.toHaveBeenCalled();

    hasAdvancedAnalyticsMock.mockResolvedValueOnce(true);
    const allowed = await getDashboard.execute(
      { profileId: PROFILE_ID, accountId: OWNER_ID, from: '2026-11-01', to: '2026-11-19' },
      now,
    );
    expect(allowed.period.from).toBe('2026-11-01');
  });

  it('returns zero-padded daily series and top links for validated range', async () => {
    const now = new Date('2026-11-13T12:00:00.000Z');
    fetchDailyProfileVisitsMock.mockResolvedValueOnce([
      { date: '2026-11-11', visits: 4 },
    ]);
    fetchDailyLinkClicksMock.mockResolvedValueOnce([
      { date: '2026-11-11', linkId: 'link-2', targetType: 'SOCIAL', clicks: 2 },
      { date: '2026-11-12', linkId: 'link-1', targetType: 'LINK', clicks: 5 },
    ]);

    const res = await getDashboard.execute(
      {
        profileId: PROFILE_ID,
        accountId: OWNER_ID,
        from: '2026-11-11',
        to: '2026-11-13',
      },
      now,
    );

    expect(res.period).toEqual({
      from: '2026-11-11',
      to: '2026-11-13',
      totalVisits: 4,
      totalClicks: 7,
    });
    expect(res.dailySeries).toEqual([
      { date: '2026-11-11', visits: 4, clicks: 2 },
      { date: '2026-11-12', visits: 0, clicks: 5 },
      { date: '2026-11-13', visits: 0, clicks: 0 },
    ]);
    expect(res.topLinks).toEqual([
      { linkId: 'link-1', targetType: 'LINK', clicks: 5 },
      { linkId: 'link-2', targetType: 'SOCIAL', clicks: 2 },
    ]);
  });
});
