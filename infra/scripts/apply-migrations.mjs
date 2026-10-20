// Aplica las migraciones de infra/database/migrations (idempotentes) y asigna la
// password de cada rol <servicio>_app_user. Uso: npm --prefix infra/scripts run db:apply
// El .sql se envia en una sola simple-query sin parametros: PostgreSQL lo ejecuta
// como una transaccion implicita (todo o nada por archivo).
import { spawnSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import pg from "pg";
import {
  APP_PASSWORD_ENV,
  MIGRATIONS_DIR,
  MONGO_ENV,
  MONGO_MIGRATION,
  SERVICES,
  appUserName,
  assertTargets,
  requireEnv
} from "./database-env.mjs";

const EXIT_OK = 0;
const EXIT_FAIL = 1;
const ICONS = { PASS: "✅", FAIL: "❌", INFO: "ℹ️" };

const report = (level, message) => console.log(`${ICONS[level]} [${level}] ${message}`);

async function assignAppPassword(client, service) {
  const role = client.escapeIdentifier(appUserName(service));
  const password = client.escapeLiteral(requireEnv(APP_PASSWORD_ENV));
  try {
    await client.query(`ALTER ROLE ${role} WITH LOGIN PASSWORD ${password}`);
  } catch (error) {
    // El mensaje de error podria citar la sentencia con la password: solo el SQLSTATE.
    throw new Error(`ALTER ROLE fallo (${error.code ?? "sin codigo"})`);
  }
}

async function applyPostgres(service) {
  const client = new pg.Client({ connectionString: requireEnv(service.envVar) });
  await client.connect();
  try {
    await client.query(await readFile(join(MIGRATIONS_DIR, service.migration), "utf8"));
    await assignAppPassword(client, service);
  } finally {
    await client.end();
  }
}

function applyMongo() {
  const script = join(MIGRATIONS_DIR, MONGO_MIGRATION);
  const result = spawnSync("mongosh", [requireEnv(MONGO_ENV), "--quiet", "--file", script], {
    stdio: ["ignore", "inherit", "inherit"]
  });
  if (result.error || result.status !== EXIT_OK) {
    throw new Error(`mongosh fallo (${result.error?.code ?? `exit ${result.status}`})`);
  }
}

async function runStep(label, step) {
  try {
    await step();
    report("PASS", `${label} aplicado`);
    return true;
  } catch (error) {
    report("FAIL", `${label}: ${error.message}`);
    return false;
  }
}

async function main() {
  report("INFO", "Destinos:");
  assertTargets();
  const results = [];
  for (const service of SERVICES) {
    results.push(await runStep(`PostgreSQL ${service.name}`, () => applyPostgres(service)));
  }
  results.push(await runStep("MongoDB template", async () => applyMongo()));
  return results.every(Boolean) ? EXIT_OK : EXIT_FAIL;
}

process.exitCode = await main().catch((error) => {
  report("FAIL", error.message);
  return EXIT_FAIL;
});
