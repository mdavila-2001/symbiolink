// Rota la contrasena del rol propietario (neondb_owner) en las 5 bases Neon y actualiza .env.
// Uso: yarn --cwd infra/scripts db:rotate-neon-owners
import { randomInt } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import pg from "pg";
import {
  ROOT_DIR,
  SERVICES,
  describeTarget,
  requireEnv
} from "./database-env.mjs";

const EXIT_OK = 0;
const EXIT_FAIL = 1;
const NEON_PASSWORD_PREFIX = "npg_";
const SUFFIX_LENGTH = 24;
const CHAR_SET = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

function generateNeonPassword() {
  const chars = [];
  for (let i = 0; i < SUFFIX_LENGTH; i++) {
    const idx = randomInt(0, CHAR_SET.length);
    chars.push(CHAR_SET[idx]);
  }
  return `${NEON_PASSWORD_PREFIX}${chars.join("")}`;
}

function toDirectUrl(urlString) {
  const parsed = new URL(urlString);
  parsed.hostname = parsed.hostname.replace("-pooler", "");
  return parsed.toString();
}

function toUpdatedUrl(originalUrlString, newPassword) {
  const parsed = new URL(originalUrlString);
  parsed.password = newPassword;
  return parsed.toString();
}

async function alterOwnerPassword(client, newPassword) {
  const safePassword = client.escapeLiteral(newPassword);
  await client.query(`ALTER ROLE neondb_owner WITH PASSWORD ${safePassword}`);
}

async function verifyPoolerConnection(updatedUrl) {
  const client = new pg.Client({ connectionString: updatedUrl });
  await client.connect();
  try {
    await client.query("SELECT 1");
  } finally {
    await client.end();
  }
}

async function updateEnvUrl(envVar, newUrl) {
  const envPath = join(ROOT_DIR, ".env");
  const content = await readFile(envPath, "utf8");
  const regex = new RegExp(`^${envVar}=.*$`, "m");
  if (!regex.test(content)) {
    throw new Error(`Variable ${envVar} no encontrada en .env`);
  }
  const updated = content.replace(regex, `${envVar}="${newUrl}"`);
  await writeFile(envPath, updated, "utf8");
}

async function rotateOwnerForService(service) {
  const currentUrl = requireEnv(service.envVar);
  const directUrl = toDirectUrl(currentUrl);
  const newPassword = generateNeonPassword();
  const directClient = new pg.Client({ connectionString: directUrl });
  await directClient.connect();
  try {
    await alterOwnerPassword(directClient, newPassword);
  } finally {
    await directClient.end();
  }
  const updatedUrl = toUpdatedUrl(currentUrl, newPassword);
  await verifyPoolerConnection(updatedUrl);
  await updateEnvUrl(service.envVar, updatedUrl);
  console.log(`✅ [PASS] Propietario de ${service.name} rotado y verificado en Neon`);
}

async function main() {
  console.log("ℹ️ [INFO] Rotando credenciales de neondb_owner en NeonDB...");
  for (const service of SERVICES) {
    console.log(`  Procesando ${service.name} (${describeTarget(requireEnv(service.envVar))})`);
    await rotateOwnerForService(service);
  }
  console.log("✅ [PASS] Rotacion de todos los neondb_owner completada exitosamente.");
  return EXIT_OK;
}

process.exitCode = await main().catch((error) => {
  console.error(`❌ [FAIL] ${error.message}`);
  return EXIT_FAIL;
});
