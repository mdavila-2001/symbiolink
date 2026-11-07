// Rota la contrasena de los roles DML (<servicio>_app_user) en NeonDB y actualiza .env.
// Uso: yarn --cwd infra/scripts db:rotate-app-password
import { randomInt } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import pg from "pg";
import {
  APP_PASSWORD_ENV,
  ROOT_DIR,
  SERVICES,
  appUserName,
  assertTargets,
  requireEnv
} from "./database-env.mjs";

const EXIT_OK = 0;
const EXIT_FAIL = 1;
const PASSWORD_LENGTH = 32;
const CHAR_SETS = {
  upper: "ABCDEFGHJKLMNPQRSTUVWXYZ",
  lower: "abcdefghijkmnopqrstuvwxyz",
  digits: "23456789",
  symbols: "!_-."
};

function generateSecurePassword(length = PASSWORD_LENGTH) {
  const allChars = Object.values(CHAR_SETS).join("");
  const password = [];
  for (const set of Object.values(CHAR_SETS)) {
    password.push(set[randomInt(0, set.length)]);
  }
  while (password.length < length) {
    password.push(allChars[randomInt(0, allChars.length)]);
  }
  for (let i = password.length - 1; i > 0; i--) {
    const j = randomInt(0, i + 1);
    [password[i], password[j]] = [password[j], password[i]];
  }
  return password.join("");
}

async function updateRolePassword(client, service, newPassword) {
  const role = client.escapeIdentifier(appUserName(service));
  const password = client.escapeLiteral(newPassword);
  try {
    await client.query(`ALTER ROLE ${role} WITH LOGIN PASSWORD ${password}`);
  } catch (error) {
    throw new Error(`ALTER ROLE fallo en ${service.name} (${error.code ?? "sin codigo"})`);
  }
}

async function rotateDatabaseRole(service, newPassword) {
  const client = new pg.Client({ connectionString: requireEnv(service.envVar) });
  await client.connect();
  try {
    await updateRolePassword(client, service, newPassword);
    console.log(`✅ [PASS] Password de ${appUserName(service)} actualizada`);
  } finally {
    await client.end();
  }
}

async function updateEnvFile(newPassword) {
  const envPath = join(ROOT_DIR, ".env");
  const content = await readFile(envPath, "utf8");
  const regex = new RegExp(`^${APP_PASSWORD_ENV}=.*$`, "m");
  if (!regex.test(content)) {
    throw new Error(`Variable ${APP_PASSWORD_ENV} no encontrada en .env`);
  }
  const updated = content.replace(regex, `${APP_PASSWORD_ENV}=${newPassword}`);
  await writeFile(envPath, updated, "utf8");
  console.log(`✅ [PASS] Archivo .env actualizado con la nueva credencial de ${APP_PASSWORD_ENV}`);
}

async function main() {
  console.log("ℹ️ [INFO] Destinos a rotar:");
  assertTargets();
  const newPassword = generateSecurePassword();

  for (const service of SERVICES) {
    await rotateDatabaseRole(service, newPassword);
  }

  await updateEnvFile(newPassword);
  console.log("✅ [PASS] Rotacion de credencial completada exitosamente.");
  return EXIT_OK;
}

process.exitCode = await main().catch((error) => {
  console.error(`❌ [FAIL] ${error.message}`);
  return EXIT_FAIL;
});
