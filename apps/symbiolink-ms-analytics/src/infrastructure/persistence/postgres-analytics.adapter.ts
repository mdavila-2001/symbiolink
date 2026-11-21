import { Inject, Injectable } from '@nestjs/common';
import type pg from 'pg';
import {
  normalizeTargetType,
  type AccountAnalyticsEntitlements,
  type DailyLinkClickRow,
  type DailyVisitRow,
  type ProfileVisitRecord,
  type UtcDateRange,
} from '../../domain/models/analytics.model.js';
import type {
  AnalyticsRepository,
  InboxTransactionExecutor,
  LinkClickRecord,
  LinkMetricsSummary,
  ProfileMappingRecord,
  ProfileTotalMetrics,
  TransactionSession,
} from '../../domain/ports/analytics-repository.port.js';
import { DB_POOL, withTransaction } from './database.provider.js';

interface PgTransactionSession extends TransactionSession {
  readonly client: pg.PoolClient;
}

const UTC_TODAY_DATE_SQL = "(CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date";

@Injectable()
export class PostgresAnalyticsAdapter
  implements AnalyticsRepository, InboxTransactionExecutor
{
  public constructor(@Inject(DB_POOL) private readonly pool: pg.Pool) {}

  public async persistVisit(
    visit: ProfileVisitRecord,
    session?: TransactionSession,
  ): Promise<void> {
    if (session) {
      await this.writeVisitAndRollup(unwrapClient(session), visit);
      return;
    }
    await withTransaction(this.pool, (client) =>
      this.writeVisitAndRollup(client, visit),
    );
  }

  public async upsertAccountEntitlements(
    entitlements: AccountAnalyticsEntitlements,
    session?: TransactionSession,
  ): Promise<void> {
    const queryable = session ? unwrapClient(session) : this.pool;
    await queryable.query(
      `INSERT INTO analytics_cqrs.account_entitlements
         (account_id, plan_code, advanced_analytics, version, updated_at)
       VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP)
       ON CONFLICT (account_id) DO UPDATE
         SET plan_code = EXCLUDED.plan_code,
             advanced_analytics = EXCLUDED.advanced_analytics,
             version = EXCLUDED.version,
             updated_at = CURRENT_TIMESTAMP
         WHERE analytics_cqrs.account_entitlements.version <= EXCLUDED.version`,
      [
        entitlements.accountId,
        entitlements.planCode,
        entitlements.advancedAnalytics,
        entitlements.version,
      ],
    );
  }

  public async hasAdvancedAnalytics(accountId: string): Promise<boolean> {
    const res = await this.pool.query<{ advanced_analytics: boolean }>(
      `SELECT advanced_analytics
       FROM analytics_cqrs.account_entitlements
       WHERE account_id = $1`,
      [accountId],
    );
    return Boolean(res.rows[0]?.advanced_analytics);
  }

  public async persistClick(
    click: LinkClickRecord,
    session?: TransactionSession,
  ): Promise<void> {
    if (session) {
      await this.writeClickAndRollup(unwrapClient(session), click);
      return;
    }
    await withTransaction(this.pool, (client) =>
      this.writeClickAndRollup(client, click),
    );
  }

  public async saveProfileMapping(
    mapping: ProfileMappingRecord,
    session?: TransactionSession,
  ): Promise<void> {
    const queryable = session ? unwrapClient(session) : this.pool;
    await queryable.query(
      `INSERT INTO analytics_cqrs.account_profile_mappings (profile_id, account_id, username)
       VALUES ($1, $2, $3)
       ON CONFLICT (profile_id) DO UPDATE SET username = EXCLUDED.username`,
      [mapping.profileId, mapping.accountId, mapping.username],
    );
  }

  public async findAccountIdForProfile(profileId: string): Promise<string | undefined> {
    const res = await this.pool.query<{ account_id: string }>(
      `SELECT account_id
       FROM analytics_cqrs.account_profile_mappings
       WHERE profile_id = $1`,
      [profileId],
    );
    return res.rows[0]?.account_id;
  }

  public async fetchProfileTotals(profileId: string): Promise<ProfileTotalMetrics> {
    const res = await this.pool.query<{ today_visits: number; total_visits: number }>(
      `SELECT
         COALESCE(SUM(CASE WHEN date = ${UTC_TODAY_DATE_SQL} THEN total_visits ELSE 0 END), 0) AS today_visits,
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

  public async fetchLinkMetricsSummary(profileId: string): Promise<LinkMetricsSummary> {
    const res = await this.pool.query<{
      link_id: string;
      target_type: string | null;
      today_clicks: number;
      total_clicks: number;
    }>(
      `SELECT
         link_id,
         MAX(target_type) AS target_type,
         COALESCE(SUM(CASE WHEN date = ${UTC_TODAY_DATE_SQL} THEN total_clicks ELSE 0 END), 0) AS today_clicks,
         COALESCE(SUM(total_clicks), 0) AS total_clicks
       FROM analytics_cqrs.daily_link_rollups
       WHERE profile_id = $1
       GROUP BY link_id`,
      [profileId],
    );
    return summarizeLinkRows(res.rows);
  }

  public async fetchDailyProfileVisits(
    profileId: string,
    range: UtcDateRange,
  ): Promise<readonly DailyVisitRow[]> {
    const res = await this.pool.query<{ day: string; total_visits: number }>(
      `SELECT to_char(date, 'YYYY-MM-DD') AS day, total_visits
       FROM analytics_cqrs.daily_profile_rollups
       WHERE profile_id = $1 AND date BETWEEN $2::date AND $3::date
       ORDER BY date ASC`,
      [profileId, range.from, range.to],
    );
    return res.rows.map((row) => ({ date: row.day, visits: Number(row.total_visits) }));
  }

  public async fetchDailyLinkClicks(
    profileId: string,
    range: UtcDateRange,
  ): Promise<readonly DailyLinkClickRow[]> {
    const res = await this.pool.query<{
      day: string;
      link_id: string;
      target_type: string | null;
      total_clicks: number;
    }>(
      `SELECT to_char(date, 'YYYY-MM-DD') AS day, link_id, target_type, total_clicks
       FROM analytics_cqrs.daily_link_rollups
       WHERE profile_id = $1 AND date BETWEEN $2::date AND $3::date
       ORDER BY date ASC`,
      [profileId, range.from, range.to],
    );
    return res.rows.map((row) => ({
      date: row.day,
      linkId: row.link_id,
      targetType: normalizeTargetType(row.target_type),
      clicks: Number(row.total_clicks),
    }));
  }

  public async runIdempotently(
    eventId: string | undefined,
    eventType: string,
    work: (session: TransactionSession) => Promise<void>,
  ): Promise<boolean> {
    return withTransaction(this.pool, async (client) => {
      if (eventId && !(await recordInboxEvent(client, eventId, eventType))) {
        return false;
      }
      const session: PgTransactionSession = { client };
      await work(session);
      return true;
    });
  }

  private async writeVisitAndRollup(
    client: pg.PoolClient,
    visit: ProfileVisitRecord,
  ): Promise<void> {
    await client.query(
      `INSERT INTO analytics_raw.profile_visits (profile_id, referrer)
       VALUES ($1, $2)`,
      [visit.profileId, visit.referrer ?? null],
    );
    await client.query(
      `INSERT INTO analytics_cqrs.daily_profile_rollups (profile_id, date, total_visits)
       VALUES ($1, ${UTC_TODAY_DATE_SQL}, 1)
       ON CONFLICT (profile_id, date)
       DO UPDATE SET total_visits = daily_profile_rollups.total_visits + 1,
                     updated_at = CURRENT_TIMESTAMP`,
      [visit.profileId],
    );
  }

  private async writeClickAndRollup(
    client: pg.PoolClient,
    click: LinkClickRecord,
  ): Promise<void> {
    const targetType = normalizeTargetType(click.targetType);
    await client.query(
      `INSERT INTO analytics_raw.link_clicks (link_id, profile_id, target_type, referrer)
       VALUES ($1, $2, $3, $4)`,
      [click.linkId, click.profileId, targetType, click.referrer ?? null],
    );
    await client.query(
      `INSERT INTO analytics_cqrs.daily_link_rollups (link_id, profile_id, target_type, date, total_clicks)
       VALUES ($1, $2, $3, ${UTC_TODAY_DATE_SQL}, 1)
       ON CONFLICT (link_id, date)
       DO UPDATE SET total_clicks = daily_link_rollups.total_clicks + 1,
                     target_type = EXCLUDED.target_type,
                     updated_at = CURRENT_TIMESTAMP`,
      [click.linkId, click.profileId, targetType],
    );
  }
}

function unwrapClient(session: TransactionSession): pg.PoolClient {
  return (session as PgTransactionSession).client;
}

function summarizeLinkRows(
  rows: readonly {
    link_id: string;
    target_type: string | null;
    today_clicks: number;
    total_clicks: number;
  }[],
): LinkMetricsSummary {
  let todayClicks = 0;
  let totalClicks = 0;
  let standardLinkClicks = 0;
  let socialLinkClicks = 0;
  const links = rows.map((row) => {
    const targetType = normalizeTargetType(row.target_type);
    const tc = Number(row.today_clicks);
    const tt = Number(row.total_clicks);
    todayClicks += tc;
    totalClicks += tt;
    if (targetType === 'SOCIAL') {
      socialLinkClicks += tt;
    } else {
      standardLinkClicks += tt;
    }
    return { linkId: row.link_id, targetType, todayClicks: tc, totalClicks: tt };
  });
  return { todayClicks, totalClicks, standardLinkClicks, socialLinkClicks, links };
}

async function recordInboxEvent(
  client: pg.PoolClient,
  eventId: string,
  eventType: string,
): Promise<boolean> {
  const res = await client.query(
    `INSERT INTO analytics_infra.inbox_events (event_id, event_type)
     VALUES ($1, $2)
     ON CONFLICT (event_id) DO NOTHING`,
    [eventId, eventType],
  );
  return (res.rowCount ?? 0) > 0;
}
