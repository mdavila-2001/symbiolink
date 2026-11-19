import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import {
  AnalyticsUnauthenticatedException,
  AnalyticsValidationException,
  ProfileAccessDeniedException,
} from '../../domain/exceptions/analytics-domain.exception.js';
import type {
  DailyLinkClickRow,
  DailyVisitRow,
} from '../../domain/models/analytics.model.js';
import type { AnalyticsRepository } from '../../domain/ports/analytics-repository.port.js';
import { GetDashboardUseCase } from './get-dashboard.use-case.js';
import { RecordVisitUseCase } from './record-visit.use-case.js';

const PROFILE_ID = '11111111-1111-4111-8111-111111111111';
const OWNER_ID = '22222222-2222-4222-8222-222222222222';
const OTHER_ID = '33333333-3333-4333-8333-333333333333';

describe('ms-analytics use cases', () => {
  let persistVisitMock: Mock<AnalyticsRepository['persistVisit']>;
  let findAccountIdForProfileMock: Mock<AnalyticsRepository['findAccountIdForProfile']>;
  let fetchProfileTotalsMock: Mock<AnalyticsRepository['fetchProfileTotals']>;
  let fetchDailyProfileVisitsMock: ReturnType<typeof vi.fn<() => Promise<readonly DailyVisitRow[]>>>;
  let fetchDailyLinkClicksMock: ReturnType<typeof vi.fn<() => Promise<readonly DailyLinkClickRow[]>>>;
  let repo: AnalyticsRepository;
  let recordVisit: RecordVisitUseCase;
  let getDashboard: GetDashboardUseCase;

  beforeEach(() => {
    fetchDailyProfileVisitsMock = vi.fn<() => Promise<readonly DailyVisitRow[]>>().mockResolvedValue([]);
    fetchDailyLinkClicksMock = vi.fn<() => Promise<readonly DailyLinkClickRow[]>>().mockResolvedValue([]);
    persistVisitMock = vi.fn<AnalyticsRepository['persistVisit']>().mockResolvedValue(undefined);
    findAccountIdForProfileMock = vi
      .fn<AnalyticsRepository['findAccountIdForProfile']>()
      .mockResolvedValue(OWNER_ID);
    fetchProfileTotalsMock = vi
      .fn<AnalyticsRepository['fetchProfileTotals']>()
      .mockResolvedValue({ todayVisits: 3, totalVisits: 10 });
    repo = {
      persistVisit: persistVisitMock,
      persistClick: vi.fn().mockResolvedValue(undefined),
      saveProfileMapping: vi.fn().mockResolvedValue(undefined),
      findAccountIdForProfile: findAccountIdForProfileMock,
      fetchProfileTotals: fetchProfileTotalsMock,
      fetchLinkMetricsSummary: vi.fn().mockResolvedValue({ todayClicks: 0, totalClicks: 0, links: [] }),
      fetchDailyProfileVisits: fetchDailyProfileVisitsMock,
      fetchDailyLinkClicks: fetchDailyLinkClicksMock,
    };
    recordVisit = new RecordVisitUseCase(repo);
    getDashboard = new GetDashboardUseCase(repo);
  });

  it('rejects invalid UUID and oversized text on RecordVisitUseCase', async () => {
    await expect(recordVisit.execute({ profileId: 'bad' })).rejects.toThrow(
      AnalyticsValidationException,
    );
    await expect(
      recordVisit.execute({ profileId: PROFILE_ID, referrer: 'x'.repeat(513) }),
    ).rejects.toThrow(AnalyticsValidationException);
    await expect(
      recordVisit.execute({ profileId: PROFILE_ID, username: 'u'.repeat(65) }),
    ).rejects.toThrow(AnalyticsValidationException);
  });

  it('rejects a non-string referrer or username instead of coercing it', async () => {
    await expect(
      recordVisit.execute({ profileId: PROFILE_ID, referrer: 12345 as unknown as string }),
    ).rejects.toThrow(AnalyticsValidationException);
    await expect(
      recordVisit.execute({ profileId: PROFILE_ID, username: { bad: true } as unknown as string }),
    ).rejects.toThrow(AnalyticsValidationException);
    expect(persistVisitMock).not.toHaveBeenCalled();
  });

  it('accepts explicit null referrer and username on the visit beacon', async () => {
    const result = await recordVisit.execute({ profileId: PROFILE_ID, referrer: null, username: null });

    expect(result).toEqual({ status: 'QUEUED' });
    expect(persistVisitMock).toHaveBeenCalledWith(PROFILE_ID, undefined);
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

  it('returns zero-padded daily series and top links for validated range', async () => {
    fetchDailyProfileVisitsMock.mockResolvedValueOnce([
      { date: '2026-11-11', visits: 4 },
    ]);
    fetchDailyLinkClicksMock.mockResolvedValueOnce([
      { date: '2026-11-11', linkId: 'link-2', clicks: 2 },
      { date: '2026-11-12', linkId: 'link-1', clicks: 5 },
    ]);

    const res = await getDashboard.execute({
      profileId: PROFILE_ID,
      accountId: OWNER_ID,
      from: '2026-11-11',
      to: '2026-11-13',
    });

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
      { linkId: 'link-1', clicks: 5 },
      { linkId: 'link-2', clicks: 2 },
    ]);
  });
});
