import 'reflect-metadata';
import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppModule } from './app.module.js';
import { DB_POOL } from './infrastructure/persistence/database.provider.js';

const PROFILE_ID = '11111111-1111-4111-8111-111111111111';
const OWNER_ID = '22222222-2222-4222-8222-222222222222';
const ATTACKER_ID = '33333333-3333-4333-8333-333333333333';

describe('Analytics HTTP contract', () => {
  let app: INestApplication<App>;
  let mockClient: { query: ReturnType<typeof vi.fn>; release: ReturnType<typeof vi.fn> };
  let mockPool: { connect: ReturnType<typeof vi.fn>; query: ReturnType<typeof vi.fn> };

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
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(DB_POOL)
      .useValue(mockPool)
      .compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('POST /api/v1/analytics/visits returns 202 QUEUED and writes visit + rollup', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/analytics/visits')
      .send({ profileId: PROFILE_ID, referrer: 'https://google.com' })
      .expect(202);

    expect(res.body).toEqual({ status: 'QUEUED' });
    expect(mockClient.query).toHaveBeenCalledWith('BEGIN');
    expect(mockClient.query).toHaveBeenCalledWith('COMMIT');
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
    mockPool.query.mockImplementation((sql: string) =>
      Promise.resolve(sql.includes('account_profile_mappings') ? { rows: [{ account_id: OWNER_ID }] } : { rows: [] }),
    );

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

  it('GET /api/v1/analytics/profiles/:id/dashboard returns consolidated rollup totals, daily series and top links for owner', async () => {
    const LINK_A = '44444444-4444-4444-8444-444444444444';
    const LINK_B = '55555555-5555-4555-8555-555555555555';
    // The profile and link rollup tables are each read twice (totals and per-day series): the SQL
    // shape tells the two apart, so the series rows really reach the response.
    mockPool.query.mockImplementation((sql: string) => {
      if (sql.includes('account_profile_mappings')) {
        return Promise.resolve({ rows: [{ account_id: OWNER_ID }] });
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
            { day: '2026-11-10', link_id: LINK_B, total_clicks: 1 },
            { day: '2026-11-11', link_id: LINK_A, total_clicks: 6 },
          ],
        });
      }
      if (sql.includes('daily_link_rollups')) {
        return Promise.resolve({ rows: [{ link_id: LINK_A, today_clicks: 2, total_clicks: 7 }] });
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
      todayClicks: 2,
      totalClicks: 7,
      links: [{ linkId: '44444444-4444-4444-8444-444444444444', todayClicks: 2, totalClicks: 7 }],
      period: { from: '2026-11-10', to: '2026-11-12', totalVisits: 4, totalClicks: 7 },
    });
    expect(res.body.dailySeries).toEqual([
      { date: '2026-11-10', visits: 0, clicks: 1 },
      { date: '2026-11-11', visits: 4, clicks: 6 },
      { date: '2026-11-12', visits: 0, clicks: 0 },
    ]);
    expect(res.body.topLinks).toEqual([
      { linkId: LINK_A, clicks: 6 },
      { linkId: LINK_B, clicks: 1 },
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
