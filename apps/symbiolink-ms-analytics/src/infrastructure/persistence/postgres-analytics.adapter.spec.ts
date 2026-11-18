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
    await adapter.persistVisit(PROFILE_ID, 'https://example.com');

    const rollupCall = mockClient.query.mock.calls.find(
      (call) => typeof call[0] === 'string' && call[0].includes('daily_profile_rollups'),
    );
    expect(rollupCall?.[0]).toContain("CURRENT_TIMESTAMP AT TIME ZONE 'UTC'");
    expect(rollupCall?.[0]).not.toContain('unique_visitors');
  });

  it('reads period metrics strictly from CQRS rollup tables using parameterized UTC dates', async () => {
    mockPool.query
      .mockResolvedValueOnce({ rows: [{ day: '2026-11-11', total_visits: 6 }] })
      .mockResolvedValueOnce({ rows: [{ day: '2026-11-12', link_id: 'link-1', total_clicks: 3 }] });

    const range = UtcDateRange.resolve('2026-11-10', '2026-11-12');
    const visits = await adapter.fetchDailyProfileVisits(PROFILE_ID, range);
    const clicks = await adapter.fetchDailyLinkClicks(PROFILE_ID, range);

    expect(visits).toEqual([{ date: '2026-11-11', visits: 6 }]);
    expect(clicks).toEqual([{ date: '2026-11-12', linkId: 'link-1', clicks: 3 }]);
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
