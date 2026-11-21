import { beforeEach, describe, expect, it, vi } from 'vitest';
import { UtcDateRange } from '../../domain/models/analytics.model.js';
import { PostgresAnalyticsAdapter } from './postgres-analytics.adapter.js';

const PROFILE_ID = '11111111-1111-4111-8111-111111111111';

describe('PostgresAnalyticsAdapter', () => {
  let mockClient: { query: ReturnType<typeof vi.fn>; release: ReturnType<typeof vi.fn> };
  let mockPool: { connect: ReturnType<typeof vi.fn>; query: ReturnType<typeof vi.fn> };
  let adapter: PostgresAnalyticsAdapter;

  beforeEach(() => {
    mockClient = {
      query: vi.fn().mockResolvedValue({ rows: [], rowCount: 1 }),
      release: vi.fn(),
    };
    mockPool = {
      connect: vi.fn().mockResolvedValue(mockClient),
      query: vi.fn().mockResolvedValue({ rows: [] }),
    };
    adapter = new PostgresAnalyticsAdapter(mockPool as unknown as import('pg').Pool);
  });

  it('persists visit in UTC rollup without writing unimplemented unique_visitors column', async () => {
    await adapter.persistVisit({ profileId: PROFILE_ID, referrer: 'https://example.com' });

    const rollupCall = mockClient.query.mock.calls.find(
      (call) => typeof call[0] === 'string' && call[0].includes('daily_profile_rollups'),
    );
    expect(rollupCall?.[0]).toContain("CURRENT_TIMESTAMP AT TIME ZONE 'UTC'");
    expect(rollupCall?.[0]).not.toContain('unique_visitors');
  });

  it('persists SOCIAL target_type in both link_clicks and daily_link_rollups', async () => {
    await adapter.persistClick({
      linkId: '44444444-4444-4444-8444-444444444444',
      profileId: PROFILE_ID,
      targetType: 'SOCIAL',
    });

    const clickCall = mockClient.query.mock.calls.find(
      (call) => typeof call[0] === 'string' && call[0].includes('link_clicks'),
    );
    const rollupCall = mockClient.query.mock.calls.find(
      (call) => typeof call[0] === 'string' && call[0].includes('daily_link_rollups'),
    );
    expect(clickCall?.[1]).toContain('SOCIAL');
    expect(rollupCall?.[0]).toContain('target_type = EXCLUDED.target_type');
    expect(rollupCall?.[1]).toContain('SOCIAL');
  });

  it('upserts and reads account_entitlements with version guard', async () => {
    const accountId = '22222222-2222-4222-8222-222222222222';
    await adapter.upsertAccountEntitlements({
      accountId,
      planCode: 'PRO',
      advancedAnalytics: true,
      version: 2,
    });
    expect(mockPool.query).toHaveBeenCalledWith(
      expect.stringContaining('analytics_cqrs.account_entitlements'),
      [accountId, 'PRO', true, 2],
    );

    mockPool.query.mockResolvedValueOnce({ rows: [{ advanced_analytics: true }] });
    expect(await adapter.hasAdvancedAnalytics(accountId)).toBe(true);

    mockPool.query.mockResolvedValueOnce({ rows: [] });
    expect(await adapter.hasAdvancedAnalytics(accountId)).toBe(false);
  });

  describe('runIdempotently (transactional inbox)', () => {
    const EVENT_ID = '77777777-7777-4777-8777-777777777777';

    it('commits the inbox row and the business write together', async () => {
      const work = vi.fn().mockResolvedValue(undefined);

      const processed = await adapter.runIdempotently(EVENT_ID, 'analytics.link.clicked', work);

      expect(processed).toBe(true);
      expect(mockClient.query).toHaveBeenCalledWith('BEGIN');
      expect(mockClient.query).toHaveBeenCalledWith('COMMIT');
      expect(mockClient.query).not.toHaveBeenCalledWith('ROLLBACK');
      expect(mockClient.release).toHaveBeenCalledTimes(1);
      expect(work).toHaveBeenCalledTimes(1);
    });

    it('rolls back the inbox insert and releases the connection when the business write fails', async () => {
      const work = vi.fn().mockRejectedValue(new Error('DB write failure'));

      await expect(
        adapter.runIdempotently(EVENT_ID, 'analytics.link.clicked', work),
      ).rejects.toThrow('DB write failure');

      expect(mockClient.query).toHaveBeenCalledWith('BEGIN');
      expect(mockClient.query).toHaveBeenCalledWith('ROLLBACK');
      expect(mockClient.query).not.toHaveBeenCalledWith('COMMIT');
      expect(mockClient.release).toHaveBeenCalledTimes(1);
    });

    it('skips the business write when the event was already processed', async () => {
      mockClient.query.mockImplementation((sql: string) =>
        Promise.resolve(sql.includes('inbox_events') ? { rows: [], rowCount: 0 } : { rows: [], rowCount: 1 }),
      );
      const work = vi.fn().mockResolvedValue(undefined);

      const processed = await adapter.runIdempotently(EVENT_ID, 'analytics.link.clicked', work);

      expect(processed).toBe(false);
      expect(work).not.toHaveBeenCalled();
      expect(mockClient.query).toHaveBeenCalledWith('COMMIT');
    });

    it('runs the write without an inbox row when the event carries no eventId', async () => {
      const work = vi.fn().mockResolvedValue(undefined);

      const processed = await adapter.runIdempotently(undefined, 'analytics.link.clicked', work);

      expect(processed).toBe(true);
      const touchedInbox = mockClient.query.mock.calls.some(
        (call) => typeof call[0] === 'string' && call[0].includes('inbox_events'),
      );
      expect(touchedInbox).toBe(false);
    });
  });

  it('reads period metrics strictly from CQRS rollup tables using parameterized UTC dates', async () => {
    mockPool.query
      .mockResolvedValueOnce({ rows: [{ day: '2026-11-11', total_visits: 6 }] })
      .mockResolvedValueOnce({ rows: [{ day: '2026-11-12', link_id: 'link-1', target_type: 'LINK', total_clicks: 3 }] });

    const range = UtcDateRange.resolve('2026-11-10', '2026-11-12');
    const visits = await adapter.fetchDailyProfileVisits(PROFILE_ID, range);
    const clicks = await adapter.fetchDailyLinkClicks(PROFILE_ID, range);

    expect(visits).toEqual([{ date: '2026-11-11', visits: 6 }]);
    expect(clicks).toEqual([{ date: '2026-11-12', linkId: 'link-1', targetType: 'LINK', clicks: 3 }]);
    expect(mockPool.query).toHaveBeenNthCalledWith(
      1,
      expect.stringContaining('analytics_cqrs.daily_profile_rollups'),
      [PROFILE_ID, '2026-11-10', '2026-11-12'],
    );
    expect(mockPool.query).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining('analytics_cqrs.daily_link_rollups'),
      [PROFILE_ID, '2026-11-10', '2026-11-12'],
    );
  });
});
