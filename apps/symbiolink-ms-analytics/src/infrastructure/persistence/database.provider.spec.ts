import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const { poolConstructor } = vi.hoisted(() => ({
  poolConstructor: vi.fn(),
}));

vi.mock('pg', () => {
  class MockPool {
    constructor(config: unknown) {
      poolConstructor(config);
    }
  }
  return {
    default: { Pool: MockPool },
    Pool: MockPool,
  };
});

import { createDbPool } from './database.provider.js';

describe('createDbPool TLS verification', () => {
  const savedEnv = { ...process.env };
  let tempDir: string | undefined;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env['DATABASE_URL'] = 'postgresql://user:pass@db.example:5432/symbiolink_analytics_db';
    delete process.env['DB_SSL'];
    delete process.env['DB_SSL_CA_PATH'];
  });

  afterEach(() => {
    process.env = { ...savedEnv };
    if (tempDir) {
      rmSync(tempDir, { recursive: true, force: true });
      tempDir = undefined;
    }
  });

  it('verifies server certificates with rejectUnauthorized: true when DB_SSL=true', () => {
    process.env['DB_SSL'] = 'true';

    createDbPool();

    expect(poolConstructor).toHaveBeenCalledWith(
      expect.objectContaining({
        ssl: { rejectUnauthorized: true },
      }),
    );
  });

  it('loads custom CA certificate when DB_SSL_CA_PATH is set alongside DB_SSL=true', () => {
    tempDir = mkdtempSync(join(tmpdir(), 'analytics-ca-'));
    const caPath = join(tempDir, 'ca.crt');
    writeFileSync(caPath, '-----BEGIN CERTIFICATE-----\nTEST\n-----END CERTIFICATE-----\n');
    process.env['DB_SSL'] = 'true';
    process.env['DB_SSL_CA_PATH'] = caPath;

    createDbPool();

    expect(poolConstructor).toHaveBeenCalledWith(
      expect.objectContaining({
        ssl: {
          rejectUnauthorized: true,
          ca: '-----BEGIN CERTIFICATE-----\nTEST\n-----END CERTIFICATE-----\n',
        },
      }),
    );
  });
});
