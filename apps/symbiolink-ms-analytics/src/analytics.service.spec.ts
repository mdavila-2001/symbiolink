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
});
