#!/usr/bin/env node
// Completa analytics_cqrs.account_profile_mappings con los perfiles ACTIVE que no tienen fila.
// Uso: yarn --cwd infra/scripts db:backfill-analytics-mappings [--dry-run]
// Lee PROFILE_DATABASE_URL y ANALYTICS_DATABASE_URL de .env (credenciales de propietario, como db:apply).
// Idempotente (ON CONFLICT DO NOTHING). Nunca imprime credenciales ni usernames.
import pg from "pg";
import { describeTarget, requireEnv } from "./database-env.mjs";
import { planBackfill } from "./analytics-mappings-backfill.mjs";

const dryRun = process.argv.includes("--dry-run");

async function withClient(url, work) {
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    return await work(client);
  } finally {
    await client.end();
  }
}

const readProfiles = (url) =>
  withClient(url, async (c) => (await c.query("SELECT id, account_id, username, status FROM profile_core.profiles")).rows);

const readMappedIds = (url) =>
  withClient(url, async (c) => (await c.query("SELECT profile_id FROM analytics_cqrs.account_profile_mappings")).rows.map((r) => r.profile_id));

async function insertMappings(url, rows) {
  return withClient(url, async (c) => {
    await c.query("BEGIN");
    try {
      for (const p of rows) {
        await c.query(
          `INSERT INTO analytics_cqrs.account_profile_mappings (profile_id, account_id, username)
           VALUES ($1, $2, $3) ON CONFLICT (profile_id) DO NOTHING`,
          [p.id, p.account_id, p.username]
        );
      }
      await c.query("COMMIT");
    } catch (error) {
      await c.query("ROLLBACK");
      throw error;
    }
  });
}

const profileUrl = requireEnv("PROFILE_DATABASE_URL");
const analyticsUrl = requireEnv("ANALYTICS_DATABASE_URL");
console.log(`Perfiles: ${describeTarget(profileUrl)}\nAnalitica: ${describeTarget(analyticsUrl)}`);

const profiles = await readProfiles(profileUrl);
const pending = planBackfill(profiles, await readMappedIds(analyticsUrl));
console.log(`${profiles.length} perfil(es), ${pending.length} sin mapeo.`);

if (dryRun || pending.length === 0) {
  console.log(dryRun ? "--dry-run: no se escribio nada." : "Nada que completar.");
} else {
  await insertMappings(analyticsUrl, pending);
  console.log(`${pending.length} mapeo(s) completado(s).`);
}
