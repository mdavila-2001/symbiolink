import {
  ForbiddenException,
  Inject,
  Injectable,
  UnauthorizedException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type pg from 'pg';
import { DB_POOL } from './database.provider.js';
import type { DashboardResponse, VisitBeaconDto } from './analytics.dto.js';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Injectable()
export class AnalyticsService {
  constructor(@Inject(DB_POOL) private readonly pool: pg.Pool) {}

  async recordVisit(dto: VisitBeaconDto): Promise<{ status: string }> {
    if (!dto || !dto.profileId || !UUID_REGEX.test(dto.profileId)) {
      throw new UnprocessableEntityException({
        type: 'https://errors.symbiolink.io/v1/validation-error',
        title: 'Validation Error',
        status: 422,
        detail: 'Invalid profileId format. Expected valid UUID.',
        code: 'ERR_VALIDATION_422',
      });
    }

    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(
        `INSERT INTO analytics_raw.profile_visits (profile_id, referrer)
         VALUES ($1, $2)`,
        [dto.profileId, dto.referrer || null],
      );

      await client.query(
        `INSERT INTO analytics_cqrs.daily_profile_rollups (profile_id, date, total_visits, unique_visitors)
         VALUES ($1, CURRENT_DATE, 1, 1)
         ON CONFLICT (profile_id, date)
         DO UPDATE SET total_visits = daily_profile_rollups.total_visits + 1,
                       updated_at = CURRENT_TIMESTAMP`,
        [dto.profileId],
      );
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }

    return { status: 'QUEUED' };
  }

  async getDashboard(profileId: string, accountId?: string): Promise<DashboardResponse> {
    if (!accountId) {
      throw new UnauthorizedException({
        type: 'https://errors.symbiolink.io/v1/unauthenticated',
        title: 'Unauthenticated',
        status: 401,
        detail: 'Missing required X-Account-Id header',
        code: 'ERR_UNAUTHENTICATED_401',
      });
    }

    const mapping = await this.pool.query(
      `SELECT account_id FROM analytics_cqrs.account_profile_mappings WHERE profile_id = $1`,
      [profileId],
    );

    if (mapping.rows.length > 0 && mapping.rows[0].account_id !== accountId) {
      throw new ForbiddenException({
        type: 'https://errors.symbiolink.io/v1/profile-access-denied',
        title: 'Profile Access Denied',
        status: 403,
        detail: 'Profile does not belong to the authenticated account',
        code: 'ERR_PROFILE_ACCESS_DENIED_403',
      });
    }

    const profileRollupRes = await this.pool.query(
      `SELECT
         COALESCE(SUM(CASE WHEN date = CURRENT_DATE THEN total_visits ELSE 0 END), 0) AS today_visits,
         COALESCE(SUM(total_visits), 0) AS total_visits
       FROM analytics_cqrs.daily_profile_rollups
       WHERE profile_id = $1`,
      [profileId],
    );

    const linkRollupRes = await this.pool.query(
      `SELECT
         link_id,
         COALESCE(SUM(CASE WHEN date = CURRENT_DATE THEN total_clicks ELSE 0 END), 0) AS today_clicks,
         COALESCE(SUM(total_clicks), 0) AS total_clicks
       FROM analytics_cqrs.daily_link_rollups
       WHERE profile_id = $1
       GROUP BY link_id`,
      [profileId],
    );

    const todayVisits = Number(profileRollupRes.rows[0]?.today_visits ?? 0);
    const totalVisits = Number(profileRollupRes.rows[0]?.total_visits ?? 0);

    let todayClicks = 0;
    let totalClicks = 0;
    const links = linkRollupRes.rows.map((row) => {
      const tc = Number(row.today_clicks);
      const tt = Number(row.total_clicks);
      todayClicks += tc;
      totalClicks += tt;
      return {
        linkId: row.link_id,
        todayClicks: tc,
        totalClicks: tt,
      };
    });

    return {
      profileId,
      todayVisits,
      totalVisits,
      todayClicks,
      totalClicks,
      links,
    };
  }

  async recordClick(linkId: string, profileId: string, referrer?: string): Promise<void> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(
        `INSERT INTO analytics_raw.link_clicks (link_id, profile_id, referrer)
         VALUES ($1, $2, $3)`,
        [linkId, profileId, referrer || null],
      );

      await client.query(
        `INSERT INTO analytics_cqrs.daily_link_rollups (link_id, profile_id, date, total_clicks)
         VALUES ($1, $2, CURRENT_DATE, 1)
         ON CONFLICT (link_id, date)
         DO UPDATE SET total_clicks = daily_link_rollups.total_clicks + 1,
                       updated_at = CURRENT_TIMESTAMP`,
        [linkId, profileId],
      );
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async saveMapping(profileId: string, accountId: string, username: string): Promise<void> {
    await this.pool.query(
      `INSERT INTO analytics_cqrs.account_profile_mappings (profile_id, account_id, username)
       VALUES ($1, $2, $3)
       ON CONFLICT (profile_id) DO UPDATE SET username = EXCLUDED.username`,
      [profileId, accountId, username],
    );
  }
}
