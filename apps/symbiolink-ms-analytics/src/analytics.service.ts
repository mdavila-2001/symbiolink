import {
  ForbiddenException,
  Inject,
  Injectable,
  UnauthorizedException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type pg from 'pg';
import { DB_POOL, withTransaction } from './database.provider.js';
import type { DashboardResponse, VisitBeaconDto } from './analytics.dto.js';

export interface LinkClickInput {
  linkId: string;
  profileId: string;
  referrer?: string;
}

export interface ProfileMappingInput {
  profileId: string;
  accountId: string;
  username: string;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const VALIDATION_ERROR_TYPE = 'https://errors.symbiolink.io/v1/validation-error';
const VALIDATION_ERROR_CODE = 'ERR_VALIDATION_422';
const MAX_REFERRER_LENGTH = 512;
const MAX_USERNAME_LENGTH = 64;

@Injectable()
export class AnalyticsService {
  constructor(@Inject(DB_POOL) private readonly pool: pg.Pool) {}

  async recordVisit(dto: VisitBeaconDto): Promise<{ status: string }> {
    this.validateVisitBeacon(dto);
    // shortcut: persist visits synchronously; queue analytics.visits.queue deferred as technical debt
    await withTransaction(this.pool, (client) =>
      this.persistVisitAndRollup(client, dto.profileId, dto.referrer),
    );
    return { status: 'QUEUED' };
  }

  private validateVisitBeacon(dto: VisitBeaconDto): void {
    this.assertValidUuid(dto?.profileId);
    this.assertOptionalString(dto.referrer, MAX_REFERRER_LENGTH, 'referrer');
    this.assertOptionalString(dto.username, MAX_USERNAME_LENGTH, 'username');
  }

  private assertValidUuid(profileId: unknown): void {
    if (typeof profileId !== 'string' || !UUID_REGEX.test(profileId)) {
      this.throwValidationError('Invalid profileId format. Expected valid UUID.');
    }
  }

  private assertOptionalString(
    value: unknown,
    maxLength: number,
    fieldName: string,
  ): void {
    if (value === undefined || value === null) {
      return;
    }
    if (typeof value !== 'string' || value.length > maxLength) {
      this.throwValidationError(
        `Invalid ${fieldName}. Expected string with at most ${maxLength} characters.`,
      );
    }
  }

  private throwValidationError(detail: string): never {
    throw new UnprocessableEntityException({
      type: VALIDATION_ERROR_TYPE,
      title: 'Validation Error',
      status: 422,
      detail,
      code: VALIDATION_ERROR_CODE,
    });
  }

  private async persistVisitAndRollup(
    client: pg.PoolClient,
    profileId: string,
    referrer?: string | null,
  ): Promise<void> {
    await client.query(
      `INSERT INTO analytics_raw.profile_visits (profile_id, referrer)
       VALUES ($1, $2)`,
      [profileId, referrer || null],
    );

    await client.query(
      `INSERT INTO analytics_cqrs.daily_profile_rollups (profile_id, date, total_visits)
       VALUES ($1, CURRENT_DATE, 1)
       ON CONFLICT (profile_id, date)
       DO UPDATE SET total_visits = daily_profile_rollups.total_visits + 1,
                     updated_at = CURRENT_TIMESTAMP`,
      [profileId],
    );
  }

  async getDashboard(profileId: string, accountId?: string): Promise<DashboardResponse> {
    this.assertValidUuid(profileId);
    this.assertAuthenticated(accountId);
    await this.assertProfileOwnership(profileId, accountId);

    const profileMetrics = await this.fetchProfileMetrics(profileId);
    const linkMetrics = await this.fetchLinkMetrics(profileId);

    return {
      profileId,
      todayVisits: profileMetrics.todayVisits,
      totalVisits: profileMetrics.totalVisits,
      todayClicks: linkMetrics.todayClicks,
      totalClicks: linkMetrics.totalClicks,
      links: linkMetrics.links,
    };
  }

  private assertAuthenticated(accountId?: string): asserts accountId is string {
    if (!accountId) {
      throw new UnauthorizedException({
        type: 'https://errors.symbiolink.io/v1/unauthenticated',
        title: 'Unauthenticated',
        status: 401,
        detail: 'Missing required X-Account-Id header',
        code: 'ERR_UNAUTHENTICATED_401',
      });
    }
  }

  private async assertProfileOwnership(profileId: string, accountId: string): Promise<void> {
    const mapping = await this.pool.query(
      `SELECT account_id FROM analytics_cqrs.account_profile_mappings WHERE profile_id = $1`,
      [profileId],
    );

    if (mapping.rows.length === 0 || mapping.rows[0].account_id !== accountId) {
      throw new ForbiddenException({
        type: 'https://errors.symbiolink.io/v1/profile-access-denied',
        title: 'Profile Access Denied',
        status: 403,
        detail: 'Profile does not belong to the authenticated account',
        code: 'ERR_PROFILE_ACCESS_DENIED_403',
      });
    }
  }

  private async fetchProfileMetrics(
    profileId: string,
  ): Promise<{ todayVisits: number; totalVisits: number }> {
    const res = await this.pool.query(
      `SELECT
         COALESCE(SUM(CASE WHEN date = CURRENT_DATE THEN total_visits ELSE 0 END), 0) AS today_visits,
         COALESCE(SUM(total_visits), 0) AS total_visits
       FROM analytics_cqrs.daily_profile_rollups
       WHERE profile_id = $1`,
      [profileId],
    );
    return {
      todayVisits: Number(res.rows[0]?.today_visits ?? 0),
      totalVisits: Number(res.rows[0]?.total_visits ?? 0),
    };
  }

  private async fetchLinkMetrics(profileId: string): Promise<{
    todayClicks: number;
    totalClicks: number;
    links: Array<{ linkId: string; todayClicks: number; totalClicks: number }>;
  }> {
    const res = await this.pool.query(
      `SELECT
         link_id,
         COALESCE(SUM(CASE WHEN date = CURRENT_DATE THEN total_clicks ELSE 0 END), 0) AS today_clicks,
         COALESCE(SUM(total_clicks), 0) AS total_clicks
       FROM analytics_cqrs.daily_link_rollups
       WHERE profile_id = $1
       GROUP BY link_id`,
      [profileId],
    );

    let todayClicks = 0;
    let totalClicks = 0;
    const links = res.rows.map((row) => {
      const tc = Number(row.today_clicks);
      const tt = Number(row.total_clicks);
      todayClicks += tc;
      totalClicks += tt;
      return { linkId: row.link_id, todayClicks: tc, totalClicks: tt };
    });

    return { todayClicks, totalClicks, links };
  }

  async recordClick(click: LinkClickInput, client?: pg.PoolClient): Promise<void> {
    if (client) {
      await this.persistClickAndRollup(client, click);
      return;
    }
    await withTransaction(this.pool, (tx) => this.persistClickAndRollup(tx, click));
  }

  private async persistClickAndRollup(client: pg.PoolClient, click: LinkClickInput): Promise<void> {
    await client.query(
      `INSERT INTO analytics_raw.link_clicks (link_id, profile_id, referrer)
       VALUES ($1, $2, $3)`,
      [click.linkId, click.profileId, click.referrer || null],
    );

    await client.query(
      `INSERT INTO analytics_cqrs.daily_link_rollups (link_id, profile_id, date, total_clicks)
       VALUES ($1, $2, CURRENT_DATE, 1)
       ON CONFLICT (link_id, date)
       DO UPDATE SET total_clicks = daily_link_rollups.total_clicks + 1,
                     updated_at = CURRENT_TIMESTAMP`,
      [click.linkId, click.profileId],
    );
  }

  async saveMapping(mapping: ProfileMappingInput, client?: pg.PoolClient): Promise<void> {
    const db = client ?? this.pool;
    await db.query(
      `INSERT INTO analytics_cqrs.account_profile_mappings (profile_id, account_id, username)
       VALUES ($1, $2, $3)
       ON CONFLICT (profile_id) DO UPDATE SET username = EXCLUDED.username`,
      [mapping.profileId, mapping.accountId, mapping.username],
    );
  }
}
