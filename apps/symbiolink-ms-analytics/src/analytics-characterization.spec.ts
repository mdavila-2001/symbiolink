import 'reflect-metadata';
import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppModule } from './app.module.js';
import {
  VISIT_EVENT_PUBLISHER,
  type VisitEventPublisher,
} from './domain/ports/visit-event-publisher.port.js';
import { DB_POOL } from './infrastructure/persistence/database.provider.js';

const PROFILE_ID = '11111111-1111-4111-8111-111111111111';
const OWNER_ID = '22222222-2222-4222-8222-222222222222';
const ATTACKER_ID = '33333333-3333-4333-8333-333333333333';

describe('Analytics HTTP contract', () => {
  let app: INestApplication<App>;
  let mockClient: { query: ReturnType<typeof vi.fn>; release: ReturnType<typeof vi.fn> };
  let mockPool: { connect: ReturnType<typeof vi.fn>; query: ReturnType<typeof vi.fn> };
  let mockPublisher: { publishProfileVisited: ReturnType<typeof vi.fn<VisitEventPublisher['publishProfileVisited']>> };

  beforeEach(async () => {
    delete process.env['RABBITMQ_URL'];
    mockClient = {
      query: vi.fn().mockResolvedValue({ rows: [] }),
      release: vi.fn(),
    };
    mockPool = {
      connect: vi.fn().mockResolvedValue(mockClient),
      query: vi.fn().mockResolvedValue({ rows: [] }),
    };
    mockPublisher = {
      publishProfileVisited: vi.fn<VisitEventPublisher['publishProfileVisited']>().mockResolvedValue(undefined),
    };
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(DB_POOL)
      .useValue(mockPool)
      .overrideProvider(VISIT_EVENT_PUBLISHER)
      .useValue(mockPublisher)
      .compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('POST /api/v1/analytics/visits returns 202 QUEUED and publishes to AMQP without writing DB directly', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/analytics/visits')
      .send({ profileId: PROFILE_ID, referrer: 'https://google.com' })
      .expect(202);

    expect(res.body).toEqual({ status: 'QUEUED' });
    expect(mockPublisher.publishProfileVisited).toHaveBeenCalledWith(
      expect.objectContaining({
        profileId: PROFILE_ID,
        referrer: 'https://google.com',
      }),
    );
    expect(mockClient.query).not.toHaveBeenCalled();
  });

  it('POST /api/v1/analytics/visits returns 422 problem+json on invalid UUID', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/analytics/visits')
      .send({ profileId: 'invalid' })
      .expect(422);

    expect(res.headers['content-type']).toContain('application/problem+json');
    expect(res.body).toMatchObject({ status: 422, code: 'ERR_VALIDATION_422' });
  });

  it('GET /api/v1/analytics/profiles/:id/dashboard returns 401 without X-Account-Id', async () => {
    const res = await request(app.getHttpServer())
      .get(`/api/v1/analytics/profiles/${PROFILE_ID}/dashboard`)
      .expect(401);

    expect(res.body).toMatchObject({ status: 401, code: 'ERR_UNAUTHENTICATED_401' });
  });

  it('GET /api/v1/analytics/profiles/:id/dashboard enforces anti-IDOR 403 for another account', async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [{ account_id: OWNER_ID }] });

    const res = await request(app.getHttpServer())
      .get(`/api/v1/analytics/profiles/${PROFILE_ID}/dashboard`)
      .set('x-account-id', ATTACKER_ID)
      .expect(403);

    expect(res.body).toMatchObject({ status: 403, code: 'ERR_PROFILE_ACCESS_DENIED_403' });
  });

  it('GET /api/v1/analytics/profiles/:id/dashboard rejects BASICO account requesting > 7d range with 403', async () => {
    mockPool.query.mockImplementation((sql: string) => {
      if (sql.includes('account_profile_mappings')) {
        return Promise.resolve({ rows: [{ account_id: OWNER_ID }] });
      }
      if (sql.includes('account_entitlements')) {
        return Promise.resolve({ rows: [{ advanced_analytics: false }] });
      }
      return Promise.resolve({ rows: [] });
    });

    const res = await request(app.getHttpServer())
      .get(`/api/v1/analytics/profiles/${PROFILE_ID}/dashboard?from=2026-10-20&to=2026-11-18`)
      .set('x-account-id', OWNER_ID)
      .expect(403);

    expect(res.body).toMatchObject({ status: 403, code: 'ERR_ANALYTICS_PERIOD_RESTRICTED_403' });
  });

  it('POST /api/v1/analytics/visits accepts an explicit null referrer and username', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/analytics/visits')
      .send({ profileId: PROFILE_ID, referrer: null, username: null })
      .expect(202);

    expect(res.body).toEqual({ status: 'QUEUED' });
  });

  it('GET /api/v1/analytics/profiles/:id/dashboard returns 403 while the profile mapping does not exist yet', async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });

    const res = await request(app.getHttpServer())
      .get(`/api/v1/analytics/profiles/${PROFILE_ID}/dashboard`)
      .set('x-account-id', OWNER_ID)
      .expect(403);

    expect(res.body).toMatchObject({ status: 403, code: 'ERR_PROFILE_ACCESS_DENIED_403' });
  });

  it('GET /api/v1/analytics/profiles/:id/dashboard returns 200 with zeros and a full series when the profile has no activity', async () => {
    mockPool.query.mockImplementation((sql: string) => {
      if (sql.includes('account_profile_mappings')) {
        return Promise.resolve({ rows: [{ account_id: OWNER_ID }] });
      }
      if (sql.includes('account_entitlements')) {
        return Promise.resolve({ rows: [{ advanced_analytics: true }] });
      }
      return Promise.resolve({ rows: [] });
    });

    const res = await request(app.getHttpServer())
      .get(`/api/v1/analytics/profiles/${PROFILE_ID}/dashboard?from=2026-11-10&to=2026-11-12`)
      .set('x-account-id', OWNER_ID)
      .expect(200);

    expect(res.body.totalVisits).toBe(0);
    expect(res.body.period).toEqual({ from: '2026-11-10', to: '2026-11-12', totalVisits: 0, totalClicks: 0 });
    expect(res.body.dailySeries).toEqual([
      { date: '2026-11-10', visits: 0, clicks: 0 },
      { date: '2026-11-11', visits: 0, clicks: 0 },
      { date: '2026-11-12', visits: 0, clicks: 0 },
    ]);
    expect(res.body.topLinks).toEqual([]);
  });

  it('GET /api/v1/analytics/profiles/:id/dashboard answers 422 (not 500) for a repeated date parameter', async () => {
    const res = await request(app.getHttpServer())
      .get(`/api/v1/analytics/profiles/${PROFILE_ID}/dashboard?from=2026-11-01&from=2026-11-02`)
      .set('x-account-id', OWNER_ID)
      .expect(422);

    expect(res.body).toMatchObject({ status: 422, code: 'ERR_VALIDATION_422' });
  });

  it('GET /api/v1/analytics/profiles/:id/dashboard returns consolidated rollup totals, daily series and top links for PRO owner', async () => {
    const LINK_A = '44444444-4444-4444-8444-444444444444';
    const LINK_B = '55555555-5555-4555-8555-555555555555';
    mockPool.query.mockImplementation((sql: string) => {
      if (sql.includes('account_profile_mappings')) {
        return Promise.resolve({ rows: [{ account_id: OWNER_ID }] });
      }
      if (sql.includes('account_entitlements')) {
        return Promise.resolve({ rows: [{ advanced_analytics: true }] });
      }
      if (sql.includes('daily_profile_rollups') && sql.includes("to_char(date, 'YYYY-MM-DD')")) {
        return Promise.resolve({ rows: [{ day: '2026-11-11', total_visits: 4 }] });
      }
      if (sql.includes('daily_profile_rollups')) {
        return Promise.resolve({ rows: [{ today_visits: 3, total_visits: 10 }] });
      }
      if (sql.includes('daily_link_rollups') && sql.includes("to_char(date, 'YYYY-MM-DD')")) {
        return Promise.resolve({
          rows: [
            { day: '2026-11-10', link_id: LINK_B, target_type: 'SOCIAL', total_clicks: 1 },
            { day: '2026-11-11', link_id: LINK_A, target_type: 'LINK', total_clicks: 6 },
          ],
        });
      }
      if (sql.includes('daily_link_rollups')) {
        return Promise.resolve({
          rows: [
            { link_id: LINK_A, target_type: 'LINK', today_clicks: 2, total_clicks: 7 },
            { link_id: LINK_B, target_type: 'SOCIAL', today_clicks: 1, total_clicks: 1 },
          ],
        });
      }
      return Promise.resolve({ rows: [] });
    });

    const res = await request(app.getHttpServer())
      .get(`/api/v1/analytics/profiles/${PROFILE_ID}/dashboard?from=2026-11-10&to=2026-11-12`)
      .set('x-account-id', OWNER_ID)
      .expect(200);

    expect(res.body).toMatchObject({
      profileId: PROFILE_ID,
      todayVisits: 3,
      totalVisits: 10,
      todayClicks: 3,
      totalClicks: 8,
      standardLinkClicks: 7,
      socialLinkClicks: 1,
      links: [
        { linkId: LINK_A, targetType: 'LINK', todayClicks: 2, totalClicks: 7 },
        { linkId: LINK_B, targetType: 'SOCIAL', todayClicks: 1, totalClicks: 1 },
      ],
      period: { from: '2026-11-10', to: '2026-11-12', totalVisits: 4, totalClicks: 7 },
    });
    expect(res.body.dailySeries).toEqual([
      { date: '2026-11-10', visits: 0, clicks: 1 },
      { date: '2026-11-11', visits: 4, clicks: 6 },
      { date: '2026-11-12', visits: 0, clicks: 0 },
    ]);
    expect(res.body.topLinks).toEqual([
      { linkId: LINK_A, targetType: 'LINK', clicks: 6 },
      { linkId: LINK_B, targetType: 'SOCIAL', clicks: 1 },
    ]);
  });

  it('GET /api/v1/analytics/profiles/:id/dashboard returns 422 on inverted or >90d range', async () => {
    await request(app.getHttpServer())
      .get(`/api/v1/analytics/profiles/${PROFILE_ID}/dashboard?from=2026-11-20&to=2026-11-10`)
      .set('x-account-id', OWNER_ID)
      .expect(422);

    const res = await request(app.getHttpServer())
      .get(`/api/v1/analytics/profiles/${PROFILE_ID}/dashboard?from=2026-01-01&to=2026-06-01`)
      .set('x-account-id', OWNER_ID)
      .expect(422);

    expect(res.body).toMatchObject({ status: 422, code: 'ERR_VALIDATION_422' });
  });
});
