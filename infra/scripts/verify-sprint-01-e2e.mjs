// Runner E2E del Sprint 01 (Tarea 3.1): recorre el flujo completo a traves del API Gateway contra el stack real
// de Docker Compose. Registro (Argon2id) -> evento AMQP -> plan BASICO + cuota de perfil -> login JWT RS256 ->
// perfil PENDING -> @username ACTIVE (anti-IDOR) -> plan -> upgrade directo rechazado (403, ADR-016) -> logout -> token revocado (Redis).
// El cambio a PRO ya no es gratuito: su flujo (checkout, evento y plan) lo cubre verify-sprint-03-e2e.mjs.
//
//   docker compose --env-file infra/docker/e2e.env -f infra/docker/docker-compose.yml \
//     -f infra/docker/docker-compose.e2e.yml --profile apps up -d --build --wait
//   node infra/scripts/verify-sprint-01-e2e.mjs [--api http://localhost:3000] [--skip-docker-evidence]
//
// Codigos de salida: 0 todo PASS · 1 algun paso fallo · 2 precondicion (argumentos o gateway inalcanzable).
// Nunca imprime tokens ni contrasenas: del jti solo se muestra un prefijo.
import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import * as flow from "./sprint-01-e2e-flow.mjs";

const ROOT_DIR = fileURLToPath(new URL("../../", import.meta.url));
const API_PREFIX = "/api/v1";
const GATEWAY_HEALTH_PATH = "/health";
const POLL_INTERVAL_MS = 2000;
const TRANSIENT_ATTEMPTS = 5;
const JTI_PREFIX_LENGTH = 8;
const MS_PER_SECOND = 1000;
const DIRECT_UPGRADE_DISABLED_CODE = "ERR_DIRECT_UPGRADE_DISABLED_403";

async function call(api, path, { method = "GET", token, body } = {}) {
  const headers = {};
  if (token !== undefined) headers.authorization = `Bearer ${token}`;
  if (body !== undefined) headers["content-type"] = "application/json";
  const response = await fetch(`${api}${API_PREFIX}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  return { status: response.status, headers: response.headers, body: parseJson(text) };
}

function parseJson(text) {
  try {
    return text.length > 0 ? JSON.parse(text) : undefined;
  } catch {
    return undefined;
  }
}

/** Reintenta mientras el consumer aun no proyecto el evento (409 *_NOT_READY_409), respetando Retry-After. */
async function callUntilReady(action, wait = sleep) {
  for (let attempt = 1; ; attempt += 1) {
    const response = await action();
    const retry = flow.isNotReady(response.status, response.body) && attempt < flow.MAX_NOT_READY_ATTEMPTS;
    if (!retry) return { ...response, attempts: attempt };
    await wait(flow.parseRetryAfterSeconds(response.headers.get("retry-after")) * MS_PER_SECOND);
  }
}

/** El primer paso tolera un gateway vivo cuyos upstream aun calientan (502/503/504). */
async function callWhileUpstreamWarms(action) {
  for (let attempt = 1; ; attempt += 1) {
    const response = await action();
    if (!flow.TRANSIENT_STATUSES.has(response.status) || attempt >= TRANSIENT_ATTEMPTS) return response;
    await sleep(POLL_INTERVAL_MS);
  }
}

function composeExec(options, service, command) {
  const files = options.composeFiles.flatMap((file) => ["-f", file]);
  const args = ["compose", "--env-file", options.envFile, ...files, "--profile", "apps", "exec", "-T", service, ...command];
  const result = spawnSync("docker", args, { cwd: ROOT_DIR, encoding: "utf8" });
  if (result.status !== 0) throw new Error(`docker compose exec ${service} fallo (codigo ${result.status}): ${result.stderr.trim()}`);
  return result.stdout.trim();
}

const authed = (ctx) => ({ token: ctx.tokens.accessToken });
const skipWithoutDocker = (ctx) => (ctx.options.dockerEvidence ? undefined : { skip: "--skip-docker-evidence" });

async function registerStep(ctx) {
  const { email, password } = ctx.identity;
  const response = await callWhileUpstreamWarms(() => call(ctx.api, "/auth/register", { method: "POST", body: { email, password } }));
  flow.expectStatus(response, 201, "registro");
  flow.expectEqual(response.body?.role, "ROLE_USER", "role");
  ctx.accountId = response.body.accountId;
  return `cuenta ${ctx.accountId.slice(0, JTI_PREFIX_LENGTH)}… creada`;
}

async function loginStep(ctx) {
  const { email, password } = ctx.identity;
  const response = await call(ctx.api, "/auth/login", { method: "POST", body: { email, password } });
  flow.expectStatus(response, 200, "login");
  flow.expectEqual(response.body?.tokenType, "Bearer", "tokenType");
  const claims = flow.decodeJwtPayload(response.body.accessToken);
  flow.expectEqual(claims.sub, ctx.accountId, "claim sub");
  flow.expectEqual(claims.role, "ROLE_USER", "claim role");
  if (typeof claims.jti !== "string" || !(claims.exp > Date.now() / MS_PER_SECOND)) throw new Error("claims jti/exp invalidos");
  Object.assign(ctx, { tokens: response.body, jti: claims.jti });
  return `JWT con sub/jti/role/exp (jti ${claims.jti.slice(0, JTI_PREFIX_LENGTH)}…)`;
}

async function createProfileStep(ctx) {
  const body = { displayName: ctx.identity.displayName };
  const response = await callUntilReady(() => call(ctx.api, "/profiles", { method: "POST", body, ...authed(ctx) }));
  flow.expectStatus(response, 201, "crear perfil");
  flow.expectEqual(response.body?.status, "PENDING", "status del perfil");
  ctx.profileId = response.body.id;
  return `PENDING en ${response.attempts} intento(s): ms-profile proyecto la cuota del evento`;
}

async function claimUsernameStep(ctx) {
  const { username } = ctx.identity;
  const claim = await call(ctx.api, `/profiles/${ctx.profileId}/claim-username`, { method: "POST", body: { username }, ...authed(ctx) });
  flow.expectStatus(claim, 200, "reclamar username");
  flow.expectEqual(claim.body?.status, "ACTIVE", "status del perfil");
  const foreign = await call(ctx.api, `/profiles/${randomUUID()}/claim-username`, { method: "POST", body: { username }, ...authed(ctx) });
  flow.expectStatus(foreign, 403, "anti-IDOR (perfil ajeno)");
  flow.expectEqual(foreign.body?.code, "ERR_PROFILE_ACCESS_DENIED_403", "code anti-IDOR");
  return `@${username} ACTIVE; perfil ajeno -> 403`;
}

async function basicPlanStep(ctx) {
  const response = await callUntilReady(() => call(ctx.api, "/plans/me", authed(ctx)));
  flow.expectStatus(response, 200, "GET /plans/me");
  flow.assertPlan(response.body, flow.EXPECTED_BASIC_PLAN);
  return `BASICO · 1 perfil · 5 enlaces · $0 (${response.attempts} intento(s)): ms-plan aprovisiono la suscripcion`;
}

function queueEvidenceStep(ctx) {
  const skipped = skipWithoutDocker(ctx);
  if (skipped) return skipped;
  const listing = composeExec(ctx.options, "rabbitmq", ["rabbitmqctl", "list_queues", "-p", "/symbiolink", "name", "messages", "consumers"]);
  flow.assertQueuesDrained(flow.parseQueueList(listing));
  return "plan/profile.user-registered.queue con consumidores y sin mensajes; dead-letter vacia";
}

async function directUpgradeRejectedStep(ctx) {
  const upgrade = await call(ctx.api, "/plans/upgrade", { method: "POST", ...authed(ctx) });
  flow.expectStatus(upgrade, 403, "upgrade directo");
  flow.expectEqual(upgrade.body?.code, DIRECT_UPGRADE_DISABLED_CODE, "code del upgrade directo");
  const plan = await call(ctx.api, "/plans/me", authed(ctx));
  flow.expectStatus(plan, 200, "GET /plans/me tras el upgrade rechazado");
  flow.assertPlan(plan.body, flow.EXPECTED_BASIC_PLAN);
  return `403 ${DIRECT_UPGRADE_DISABLED_CODE}: la cuenta sigue en BASICO (PRO solo por checkout)`;
}

async function logoutStep(ctx) {
  const response = await call(ctx.api, "/auth/logout", { method: "POST", ...authed(ctx) });
  flow.expectStatus(response, 204, "logout");
  return "204 No Content";
}

async function revokedTokenStep(ctx) {
  const response = await call(ctx.api, "/plans/me", authed(ctx));
  flow.expectStatus(response, 401, "token revocado en el gateway");
  return "el gateway rechaza el jti revocado con 401";
}

function redisEvidenceStep(ctx) {
  const skipped = skipWithoutDocker(ctx);
  if (skipped) return skipped;
  const exists = composeExec(ctx.options, "redis", ["redis-cli", "EXISTS", `jwt:blacklist:${ctx.jti}`]);
  flow.expectEqual(exists, "1", "EXISTS jwt:blacklist:<jti>");
  return `jwt:blacklist:${ctx.jti.slice(0, JTI_PREFIX_LENGTH)}… presente en Redis`;
}

const STEPS = [
  ["POST /auth/register (Argon2id + outbox)", registerStep],
  ["POST /auth/login (JWT RS256)", loginStep],
  ["POST /profiles (cuota proyectada por ms-profile)", createProfileStep],
  ["POST /profiles/:id/claim-username (anti-IDOR)", claimUsernameStep],
  ["GET /plans/me (BASICO aprovisionado por ms-plan)", basicPlanStep],
  ["RabbitMQ: colas user-registered consumidas", queueEvidenceStep],
  ["POST /plans/upgrade (rechazado: PRO solo por checkout)", directUpgradeRejectedStep],
  ["POST /auth/logout (blacklist del jti)", logoutStep],
  ["GET /plans/me con el token revocado", revokedTokenStep],
  ["Redis: jwt:blacklist:<jti> existe", redisEvidenceStep],
];

async function runStep(name, step, ctx) {
  try {
    const outcome = await step(ctx);
    if (typeof outcome === "object") return { name, outcome: flow.OUTCOME.SKIP, detail: outcome.skip };
    return { name, outcome: flow.OUTCOME.PASS, detail: outcome };
  } catch (error) {
    return { name, outcome: flow.OUTCOME.FAIL, detail: error instanceof Error ? error.message : String(error) };
  }
}

async function runSteps(ctx) {
  const results = [];
  for (const [name, step] of STEPS) {
    const failed = results.some((result) => result.outcome === flow.OUTCOME.FAIL);
    const result = failed ? { name, outcome: flow.OUTCOME.SKIP, detail: "paso previo fallido" } : await runStep(name, step, ctx);
    results.push({ ...result, index: results.length + 1 });
    console.log(flow.formatStepLine(results.at(-1)));
  }
  return results;
}

async function waitForGateway(api, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      if ((await fetch(`${api}${GATEWAY_HEALTH_PATH}`)).ok) return true;
    } catch {
      // el stack aun arranca: se reintenta hasta el limite.
    }
    await sleep(POLL_INTERVAL_MS);
  }
  return false;
}

function parseOrExit() {
  try {
    return flow.parseArgs(process.argv.slice(2));
  } catch (error) {
    console.error(`${error.message}\nUso: node verify-sprint-01-e2e.mjs [--api URL] [--skip-docker-evidence] [--compose-file F]... [--env-file F] [--timeout-ms N]`);
    process.exit(flow.EXIT_PRECONDITION);
  }
}

async function main() {
  const options = parseOrExit();
  console.log(`Sprint 01 · E2E contra ${options.api}\n`);
  if (!(await waitForGateway(options.api, options.timeoutMs))) {
    console.error(`El gateway no respondio en ${options.api}${GATEWAY_HEALTH_PATH}. Levanta el stack (ver la cabecera de este script) y genera las claves con: node infra/scripts/generate-jwt-keys.mjs`);
    return flow.EXIT_PRECONDITION;
  }
  const results = await runSteps({ api: options.api, options, identity: flow.buildRunIdentity(randomUUID()) });
  console.log(flow.summarize(results).line);
  return flow.exitCodeFor(results);
}

process.exitCode = await main();
