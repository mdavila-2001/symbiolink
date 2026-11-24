import { readFileSync } from 'node:fs';
import pg from 'pg';

const { Pool } = pg;

export const DB_POOL = 'DB_POOL';

function buildSslConfig(): false | { rejectUnauthorized: true; ca?: string } {
  if (process.env['DB_SSL'] !== 'true') {
    return false;
  }
  const caPath = process.env['DB_SSL_CA_PATH'];
  return caPath
    ? { rejectUnauthorized: true, ca: readFileSync(caPath, 'utf8') }
    : { rejectUnauthorized: true };
}

export function createDbPool(): pg.Pool {
  const databaseUrl = process.env['DATABASE_URL'];
  const dbPassword = process.env['DB_PASSWORD'];
  if (!databaseUrl && !dbPassword) {
    throw new Error(
      'Database password must be configured via DATABASE_URL or DB_PASSWORD environment variable.',
    );
  }

  const connectionString =
    databaseUrl ||
    `postgresql://${process.env['DB_USER'] || 'analytics_app_user'}:${dbPassword}@${process.env['DB_HOST'] || 'localhost'}:${process.env['DB_PORT'] || '5432'}/${process.env['DB_NAME'] || 'symbiolink_analytics_db'}`;

  return new Pool({
    connectionString,
    ssl: buildSslConfig(),
    max: 10,
    idleTimeoutMillis: 30000,
  });
}

export async function withTransaction<T>(
  pool: pg.Pool,
  fn: (client: pg.PoolClient) => Promise<T>,
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
