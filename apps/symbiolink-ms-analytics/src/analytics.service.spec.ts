import { describe, it, expect, vi, beforeEach } from 'vitest';
import { AnalyticsService } from './analytics.service.js';
import { UnprocessableEntityException, UnauthorizedException, ForbiddenException } from '@nestjs/common';

describe('AnalyticsService', () => {
  let service: AnalyticsService;
  let mockPool: any;
  let mockClient: any;

  beforeEach(() => {
    mockClient = {
      query: vi.fn().mockResolvedValue({ rows: [] }),
      release: vi.fn(),
    };
    mockPool = {
      connect: vi.fn().mockResolvedValue(mockClient),
      query: vi.fn().mockResolvedValue({ rows: [] }),
    };
    service = new AnalyticsService(mockPool);
  });

  it('rejects invalid uuid profileId with 422', async () => {
    await expect(service.recordVisit({ profileId: 'invalid-id' })).rejects.toThrow(
      UnprocessableEntityException,
    );
  });

  it('records visit returning 202 status QUEUED', async () => {
    const validUuid = '11111111-1111-1111-1111-111111111111';
    const res = await service.recordVisit({ profileId: validUuid, referrer: 'google.com' });
    expect(res).toEqual({ status: 'QUEUED' });
    expect(mockClient.query).toHaveBeenCalledWith('BEGIN');
    expect(mockClient.query).toHaveBeenCalledWith('COMMIT');
  });

  it('requires accountId for dashboard', async () => {
    await expect(service.getDashboard('11111111-1111-1111-1111-111111111111')).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('enforces anti-IDOR on dashboard', async () => {
    const profileId = '11111111-1111-1111-1111-111111111111';
    const ownerAccountId = '22222222-2222-2222-2222-222222222222';
    const attackerAccountId = '33333333-3333-3333-3333-333333333333';

    mockPool.query.mockResolvedValueOnce({
      rows: [{ account_id: ownerAccountId }],
    });

    await expect(service.getDashboard(profileId, attackerAccountId)).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('denies dashboard access when profile mapping does not exist yet (anti-IDOR)', async () => {
    const profileId = '11111111-1111-1111-1111-111111111111';
    const accountId = '22222222-2222-2222-2222-222222222222';

    mockPool.query.mockResolvedValueOnce({ rows: [] });

    await expect(service.getDashboard(profileId, accountId)).rejects.toMatchObject({
      response: expect.objectContaining({
        status: 403,
        code: 'ERR_PROFILE_ACCESS_DENIED_403',
      }),
    });
  });

  it('allows dashboard access when profile mapping belongs to authenticated account', async () => {
    const profileId = '11111111-1111-1111-1111-111111111111';
    const ownerAccountId = '22222222-2222-2222-2222-222222222222';

    mockPool.query
      .mockResolvedValueOnce({ rows: [{ account_id: ownerAccountId }] })
      .mockResolvedValueOnce({ rows: [{ total_visits: 10, today_visits: 3 }] })
      .mockResolvedValueOnce({ rows: [] });

    const dashboard = await service.getDashboard(profileId, ownerAccountId);

    expect(dashboard).toEqual({
      profileId,
      todayVisits: 3,
      totalVisits: 10,
      todayClicks: 0,
      totalClicks: 0,
      links: [],
    });
  });

  it('does not write unimplemented unique_visitors column on visit rollup', async () => {
    const validUuid = '11111111-1111-1111-1111-111111111111';
    await service.recordVisit({ profileId: validUuid });

    const rollupQuery = mockClient.query.mock.calls.find(
      (call: unknown[]) => typeof call[0] === 'string' && call[0].includes('daily_profile_rollups'),
    )?.[0] as string;

    expect(rollupQuery).toBeDefined();
    expect(rollupQuery).not.toContain('unique_visitors');
  });

  it('rejects referrer longer than 512 chars or non-string with 422', async () => {
    const validUuid = '11111111-1111-1111-8111-111111111111';
    const oversized = 'https://example.com/' + 'a'.repeat(500);

    await expect(
      service.recordVisit({ profileId: validUuid, referrer: oversized }),
    ).rejects.toThrow(UnprocessableEntityException);
    await expect(
      service.recordVisit({
        profileId: validUuid,
        referrer: 12345 as unknown as string,
      }),
    ).rejects.toThrow(UnprocessableEntityException);
  });

  it('rejects username longer than 64 chars or non-string with 422', async () => {
    const validUuid = '11111111-1111-1111-8111-111111111111';
    await expect(
      service.recordVisit({ profileId: validUuid, username: 'u'.repeat(65) }),
    ).rejects.toThrow(UnprocessableEntityException);
    await expect(
      service.recordVisit({
        profileId: validUuid,
        username: { bad: true } as unknown as string,
      }),
    ).rejects.toThrow(UnprocessableEntityException);
  });

  it('rejects non-UUID profileId on getDashboard with 422 before querying Postgres', async () => {
    await expect(
      service.getDashboard('not-a-uuid', '22222222-2222-2222-2222-222222222222'),
    ).rejects.toThrow(UnprocessableEntityException);
    expect(mockPool.query).not.toHaveBeenCalled();
  });

  it('accepts explicit null referrer and username on visit beacon', async () => {
    const validUuid = '11111111-1111-1111-8111-111111111111';
    const result = await service.recordVisit({
      profileId: validUuid,
      referrer: null,
      username: null,
    });
    expect(result).toEqual({ status: 'QUEUED' });
  });
});
