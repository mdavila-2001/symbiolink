import pg from 'pg';

const { Pool } = pg;

export const DB_POOL = 'DB_POOL';

export function createDbPool(): pg.Pool {
  const connectionString =
    process.env['DATABASE_URL'] ||
    `postgresql://${process.env['DB_USER'] || 'analytics_app_user'}:${process.env['DB_PASSWORD'] || 'change-me-Min12-Mixed-Chars-9!'}@${process.env['DB_HOST'] || 'localhost'}:${process.env['DB_PORT'] || '5432'}/${process.env['DB_NAME'] || 'symbiolink_analytics_db'}`;

  const ssl =
    process.env['DB_SSL'] === 'true'
      ? { rejectUnauthorized: false }
      : false;

  return new Pool({
    connectionString,
    ssl,
    max: 10,
    idleTimeoutMillis: 30000,
  });
}
