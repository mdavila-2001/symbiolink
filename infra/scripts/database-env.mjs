// Configuracion compartida de apply-migrations.mjs y verify-databases.mjs.
// Carga .env (sin pisar variables ya definidas) y describe los 6 servicios SQL.
// Nunca imprime credenciales: solo host/base de cada destino.
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
export const MIGRATIONS_DIR = join(ROOT_DIR, "infra", "database", "migrations");
export const MONGO_MIGRATION = "06_symbiolink_template_mongo.js";
export const MONGO_ENV = "MONGODB_URI";
export const APP_PASSWORD_ENV = "SYMBIOLINK_APP_USER_PASSWORD";

const ENV_FILE = join(ROOT_DIR, ".env");

const INFRA_TABLES = ["outbox_messages", "inbox_events"];

function outboxProbe(schema) {
  return `INSERT INTO ${schema}.outbox_messages (aggregate_type, aggregate_id, event_type, payload)
    VALUES ('probe', 'probe', 'probe', '{}') RETURNING id`;
}

// tables: esquema -> tablas esperadas; probeInsert: fila minima para comprobar el UUID por defecto
export const SERVICES = [
  {
    name: "identity",
    envVar: "IDENTITY_DATABASE_URL",
    migration: "01_symbiolink_identity_db.sql",
    tables: { identity_core: ["accounts", "refresh_sessions"], identity_infra: INFRA_TABLES },
    probeInsert: `INSERT INTO identity_core.accounts (email, password_hash)
      VALUES ('verify-probe@example.invalid', 'probe') RETURNING id`
  },
  {
    name: "profile",
    envVar: "PROFILE_DATABASE_URL",
    migration: "02_symbiolink_profile_db.sql",
    tables: {
      profile_core: [
        "profiles",
        "links",
        "content_blocks",
        "entitlements_projections",
        "template_policies",
        "link_sources",
        "custom_templates"
      ],
      profile_infra: INFRA_TABLES
    },
    probeInsert: `INSERT INTO profile_core.profiles (account_id)
      VALUES ('00000000-0000-0000-0000-000000000000') RETURNING id`
  },
  {
    name: "plan",
    envVar: "PLAN_DATABASE_URL",
    migration: "03_symbiolink_plan_db.sql",
    tables: { plan_core: ["plan_definitions", "plan_features", "subscriptions"], plan_infra: INFRA_TABLES },
    probeInsert: outboxProbe("plan_infra")
  },
  {
    name: "media",
    envVar: "MEDIA_DATABASE_URL",
    migration: "04_symbiolink_media_db.sql",
    tables: { media_core: ["media_assets"], media_infra: INFRA_TABLES },
    probeInsert: outboxProbe("media_infra")
  },
  {
    name: "analytics",
    envVar: "ANALYTICS_DATABASE_URL",
    migration: "05_symbiolink_analytics_db.sql",
    tables: {
      analytics_raw: ["profile_visits", "link_clicks"],
      analytics_cqrs: ["account_profile_mappings", "daily_profile_rollups", "daily_link_rollups", "account_entitlements"],
      analytics_infra: INFRA_TABLES
    },
    probeInsert: outboxProbe("analytics_infra")
  },
  {
    name: "payments",
    envVar: "PAYMENTS_DATABASE_URL",
    migration: "07_symbiolink_payments_db.sql",
    tables: {
      payments_core: ["payments", "payment_error_logs", "blocked_cards"],
      payments_infra: ["outbox_messages", "webhook_events"]
    },
    probeInsert: outboxProbe("payments_infra")
  }
];

export const appUserName = (service) => `${service.name}_app_user`;

if (existsSync(ENV_FILE)) {
  process.loadEnvFile(ENV_FILE);
}

export function requireEnv(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Variable de entorno obligatoria sin definir: ${name}`);
  }
  return value;
}

// Misma URL del propietario pero autenticada como el rol DML del servicio.
export function appUserUrl(service, ownerUrl) {
  const url = new URL(ownerUrl);
  url.username = appUserName(service);
  url.password = requireEnv(APP_PASSWORD_ENV);
  return url.toString();
}

export function describeTarget(connectionUrl) {
  const url = new URL(connectionUrl);
  return `${url.host}${url.pathname}`;
}

// Guardia anti-destino-accidental: falla si falta una variable y muestra a donde se conectara.
export function assertTargets() {
  requireEnv(APP_PASSWORD_ENV);
  for (const service of SERVICES) {
    console.log(`  ${service.name.padEnd(10)} -> ${describeTarget(requireEnv(service.envVar))}`);
  }
  console.log(`  ${"template".padEnd(10)} -> ${describeTarget(requireEnv(MONGO_ENV))}`);
}
