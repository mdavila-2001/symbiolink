// Logica pura del runner E2E del Sprint 04 (sin red, sin Docker, sin fs):
// Flujo A (ciclo de vida y expiracion PRO), Flujo B (reembolso y downgrade),
// Flujo C (moderacion de cuentas) y Flujo D (retiro de plantillas).
// Todo se prueba de forma determinista con node:test.
import * as base from "./sprint-01-e2e-flow.mjs";
import { assertUuid } from "./sprint-02-e2e-flow.mjs";
import {
  MONTHLY_PERIOD,
  PREMIUM_THEME_ID,
  PRO_PLAN_CODE,
  buildActiveScheduleWindow,
  buildFutureScheduleWindow,
  buildCheckoutPayload,
  assertCheckoutCreated,
  assertProblem,
} from "./sprint-03-e2e-flow.mjs";

export {
  DEAD_LETTER_QUEUE,
  EXIT_FAIL,
  EXIT_OK,
  EXIT_PRECONDITION,
  MAX_NOT_READY_ATTEMPTS,
  OUTCOME,
  TRANSIENT_STATUSES,
  buildRunIdentity,
  decodeJwtPayload,
  expectEqual,
  expectStatus,
  formatStepLine,
  isNotReady,
  parseArgs,
  parseRetryAfterSeconds,
} from "./sprint-01-e2e-flow.mjs";
export { assertUuid } from "./sprint-02-e2e-flow.mjs";
export {
  MONTHLY_PERIOD,
  PREMIUM_THEME_ID,
  PRO_PLAN_CODE,
  buildActiveScheduleWindow,
  buildFutureScheduleWindow,
  buildCheckoutPayload,
  assertCheckoutCreated,
  assertProblem,
} from "./sprint-03-e2e-flow.mjs";

export const PAYMENT_RESULT_QUEUE = "plan.payment-result.queue";
export const USER_MODERATION_QUEUE = "profile.user-moderation.queue";
export const TEMPLATE_POLICY_QUEUE = "profile.template-policy.queue";
export const ENTITLEMENTS_CHANGED_QUEUE = "profile.entitlements-changed.queue";

export const SPRINT_04_FUNCTIONAL_QUEUES = Object.freeze([
  PAYMENT_RESULT_QUEUE,
  USER_MODERATION_QUEUE,
  TEMPLATE_POLICY_QUEUE,
  ENTITLEMENTS_CHANGED_QUEUE,
]);

export const FLOW_D_MODE = Object.freeze({
  REST_E2E: "REST_E2E",
  AMQP_CONSUMER_ONLY: "AMQP_CONSUMER_ONLY",
});

export const BASIC_MAX_ACTIVE_LINKS = 5;
export const DEFAULT_FALLBACK_THEME_ID = "minimal";
export const TEST_DISP_TEMPLATE_ID = "creator";
export const EXPECTED_E2E_PG_SERVICE = "e2e-pg";
export const EXPECTED_E2E_ENV_PATH = "infra/docker/e2e.env";
export const EXPECTED_E2E_COMPOSE_PATH = "infra/docker/docker-compose.e2e.yml";
export const ALLOWED_E2E_DATABASES = new Set(["symbiolink_identity_db", "symbiolink_plan_db"]);

export const PROBLEM_UNAUTHENTICATED = "ERR_UNAUTHENTICATED_401";
export const PROBLEM_FORBIDDEN = "ERR_FORBIDDEN_403";
export const PROBLEM_ACCOUNT_SUSPENDED = "ERR_ACCOUNT_SUSPENDED_401";
export const PROBLEM_NOT_FOUND = "ERR_NOT_FOUND_404";

const HEX_LENGTH = 8;

function normalizePosixPath(value) {
  return String(value ?? "")
    .trim()
    .replaceAll("\\", "/")
    .replace(/^\.\//, "");
}

function isPrivateOrLocalAddress(host) {
  if (host === "local" || host === "127.0.0.1" || host === "::1") {
    return true;
  }
  return /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host);
}

export function parseEnvValue(envContent, key) {
  const prefix = `${key}=`;
  for (const rawLine of String(envContent ?? "").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (line.length === 0 || line.startsWith("#")) continue;
    if (line.startsWith(prefix)) {
      return line.slice(prefix.length).trim().replace(/^['"]|['"]$/g, "");
    }
  }
  return "";
}

export function resolveRabbitPublishConfig(envFileContent, env = process.env) {
  const user = env.E2E_RABBIT_USER || parseEnvValue(envFileContent, "RABBITMQ_USER");
  const password = env.E2E_RABBIT_PASSWORD || parseEnvValue(envFileContent, "RABBITMQ_PASSWORD");
  const vhost = env.E2E_RABBIT_VHOST || parseEnvValue(envFileContent, "RABBITMQ_VHOST") || "/symbiolink";
  if (!user || !password) {
    throw new Error("Faltan credenciales RabbitMQ (E2E_RABBIT_USER/E2E_RABBIT_PASSWORD o RABBITMQ_* en e2e.env)");
  }
  return { user, password, vhost };
}

export function buildAdminIdentity(uuid) {
  assertUuid(uuid, "adminUuid");
  const tag = uuid.replaceAll("-", "").slice(0, HEX_LENGTH).toLowerCase();
  return {
    email: `e2e-admin-${tag}@symbiolink.test`,
    password: `E2e-Admin04-${tag}-Pass!`,
    role: "ROLE_ADMIN",
  };
}

export function assertSubscriptionCanceled(planBody) {
  base.expectEqual(planBody?.status, "ACTIVE", "subscription status cancel_at_period_end");
  base.expectEqual(planBody?.cancelAtPeriodEnd, true, "cancelAtPeriodEnd");
  base.expectEqual(planBody?.tier, PRO_PLAN_CODE, "tier PRO conservado antes de fin de ciclo");
  if (!planBody?.currentPeriodEnd) {
    throw new Error("currentPeriodEnd debe estar definido en suscripcion con cancelacion programada");
  }
}

export function assertSubscriptionExpired(planBody) {
  base.expectEqual(planBody?.tier, "BASICO", "tier degradado a BASICO tras expiracion");
  base.expectEqual(planBody?.entitlements?.maxProfiles, 1, "entitlements maxProfiles BASICO");
  base.expectEqual(planBody?.entitlements?.maxActiveLinks, BASIC_MAX_ACTIVE_LINKS, "entitlements maxActiveLinks BASICO");
}

export function assertLinksNormalizedAfterDowngrade(profile, expectedVisibleIds) {
  const links = profile?.links ?? [];
  if (links.length > BASIC_MAX_ACTIVE_LINKS) {
    throw new Error(`enlaces activos tras downgrade (${links.length}) exceden el limite BASICO (${BASIC_MAX_ACTIVE_LINKS})`);
  }
  const actualIds = new Set(links.map((link) => link.id));
  for (const id of expectedVisibleIds) {
    if (!actualIds.has(id)) {
      throw new Error(`el enlace ${id} deberia ser visible tras limpiar su programacion en cascada`);
    }
  }
}

export function assertRefundResponse(refundBody, expectedPaymentId) {
  assertUuid(expectedPaymentId, "expectedPaymentId");
  base.expectEqual(refundBody?.paymentId, expectedPaymentId, "paymentId en refund");
  base.expectEqual(refundBody?.status, "REFUNDED", "payment status tras refund");
}

export function assertAccountModeration(responseBody, expectedAccountId, expectedStatus) {
  assertUuid(expectedAccountId, "expectedAccountId");
  base.expectEqual(responseBody?.accountId, expectedAccountId, "moderation accountId");
  base.expectEqual(responseBody?.status, expectedStatus, "moderation status");
}

export function assertPublicProfileSuspended(response) {
  if (response.status !== 404 && response.status !== 410) {
    throw new Error(`Perfil público suspendido debe responder 404 o 410, se recibió: ${response.status}`);
  }
  const robotsTag = response.headers?.get ? response.headers.get("x-robots-tag") : response.headers?.["x-robots-tag"];
  if (!robotsTag || !robotsTag.toLowerCase().includes("noindex")) {
    throw new Error(`Se esperaba cabecera X-Robots-Tag con noindex, se recibió: ${robotsTag ?? "ausente"}`);
  }
}

export function assertPublicProfileRestored(profile, expected) {
  base.expectEqual(profile?.username, expected.username, "username de perfil restaurado");
  base.expectEqual(profile?.status, "ACTIVE", "status de perfil restaurado");
}

export function assertTemplateDeactivatedReset(profile, expectedFallbackThemeId = DEFAULT_FALLBACK_THEME_ID) {
  const actualTheme = profile?.themeId ?? profile?.templateId;
  base.expectEqual(actualTheme, expectedFallbackThemeId, "themeId reseteado a minimal");
}

function parseNonNegativeInt(rawValue, fieldName, queueName) {
  if (!/^\d+$/.test(rawValue ?? "")) {
    throw new Error(`Valor inválido para ${fieldName} en cola '${queueName}': '${rawValue ?? ""}'`);
  }
  return Number(rawValue);
}

export function parseSprint04QueueList(stdout) {
  const queues = new Map();
  for (const line of String(stdout ?? "").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (trimmed.length === 0) continue;
    const parts = trimmed.split(/\s+/);
    if (parts.length !== 4) {
      throw new Error(`Registro de cola RabbitMQ incompleto o inválido: '${trimmed}'`);
    }
    const [name, rawReady, rawUnack, rawConsumers] = parts;
    const messagesReady = parseNonNegativeInt(rawReady, "messages_ready", name);
    const messagesUnacknowledged = parseNonNegativeInt(rawUnack, "messages_unacknowledged", name);
    const consumers = parseNonNegativeInt(rawConsumers, "consumers", name);
    queues.set(name, {
      messagesReady,
      messagesUnacknowledged,
      messages: messagesReady + messagesUnacknowledged,
      consumers,
    });
  }
  return queues;
}

function assertQueueEmpty(name, queue, label) {
  const ready = queue.messagesReady;
  const unack = queue.messagesUnacknowledged;
  const total = queue.messages;
  if (
    !Number.isInteger(ready) ||
    !Number.isInteger(unack) ||
    !Number.isInteger(total) ||
    ready !== 0 ||
    unack !== 0 ||
    total !== 0 ||
    ready + unack !== total
  ) {
    throw new Error(
      `${label} '${name}' no está vacía (messages_ready=${ready}, messages_unacknowledged=${unack}, messages=${total})`,
    );
  }
}

export function assertSprint04QueuesDrained(queues) {
  for (const name of SPRINT_04_FUNCTIONAL_QUEUES) {
    const queue = queues.get(name);
    if (queue === undefined) {
      throw new Error(`la cola funcional obligatoria '${name}' no existe en RabbitMQ`);
    }
    if (!Number.isInteger(queue.consumers) || queue.consumers < 1) {
      throw new Error(`la cola '${name}' no tiene consumidores activos (consumers=${queue.consumers})`);
    }
    assertQueueEmpty(name, queue, "la cola funcional");
  }
  const dlq = queues.get(base.DEAD_LETTER_QUEUE);
  if (dlq === undefined) {
    throw new Error(`la cola '${base.DEAD_LETTER_QUEUE}' no existe en RabbitMQ`);
  }
  assertQueueEmpty(base.DEAD_LETTER_QUEUE, dlq, "la cola de muertos (DLQ)");
}

export function buildTemplateDeactivatedEvent({
  eventId = "11111111-2222-3333-4444-555555555555",
  templateId = TEST_DISP_TEMPLATE_ID,
  fallbackThemeId = DEFAULT_FALLBACK_THEME_ID,
  nowIso = new Date().toISOString(),
} = {}) {
  assertUuid(eventId, "eventId");
  return {
    eventId,
    eventType: "template.deactivated",
    timestamp: nowIso,
    producer: "ms-template",
    payload: {
      templateId,
      fallbackThemeId,
      deactivatedAt: nowIso,
    },
  };
}

export function assertSafeDisposableEnvironment(options, targetService = EXPECTED_E2E_PG_SERVICE) {
  if (targetService !== EXPECTED_E2E_PG_SERVICE) {
    throw new Error(`Servicio SQL rechazado: solo se permite '${EXPECTED_E2E_PG_SERVICE}', recibido '${targetService}'.`);
  }
  const normalizedEnv = normalizePosixPath(options?.envFile);
  if (normalizedEnv !== EXPECTED_E2E_ENV_PATH) {
    throw new Error(
      `Archivo de entorno rechazado ('${options?.envFile}'): solo se permite '${EXPECTED_E2E_ENV_PATH}'.`,
    );
  }
  const composeFiles = Array.isArray(options?.composeFiles) ? options.composeFiles.map(normalizePosixPath) : [];
  if (!composeFiles.includes(EXPECTED_E2E_COMPOSE_PATH)) {
    throw new Error(
      `Configuración Compose rechazada: falta el override desechable '${EXPECTED_E2E_COMPOSE_PATH}'.`,
    );
  }
}

export function assertSafeSqlDatabase(dbName) {
  if (!ALLOWED_E2E_DATABASES.has(dbName)) {
    throw new Error(`Base de datos '${dbName}' no autorizada para mutaciones E2E.`);
  }
}

export function assertDisposablePostgresIdentity(rawRow, expectedDbName) {
  assertSafeSqlDatabase(expectedDbName);
  const parts = String(rawRow ?? "").trim().split("|");
  if (parts.length !== 3) {
    throw new Error(`Identidad de Postgres desechable inválida: '${rawRow}'`);
  }
  const [currentDb, serverHost, inRecovery] = parts;
  base.expectEqual(currentDb, expectedDbName, "current_database() en e2e-pg");
  if (!isPrivateOrLocalAddress(serverHost)) {
    throw new Error(`Host de Postgres sospechoso o externo ('${serverHost}'): abortando operación SQL.`);
  }
  if (inRecovery !== "f" && inRecovery !== "false") {
    throw new Error(`La instancia Postgres está en modo réplica/recovery ('${inRecovery}').`);
  }
}

export function parseExpiryWorkerCount(stdout) {
  const lastLine = String(stdout ?? "")
    .trim()
    .split(/\r?\n/)
    .at(-1)
    ?.trim();
  if (!/^\d+$/.test(lastLine ?? "")) {
    throw new Error(`Salida inesperada del worker de expiración: '${stdout}'`);
  }
  return Number(lastLine);
}

/**
 * Código de salida estricto para Sprint 04:
 * - 1 (FAIL): al menos un paso falló.
 * - 2 (PRECONDITION/INCOMPLETE): sin pasos, al menos un SKIP o Flujo D en modalidad AMQP_CONSUMER_ONLY.
 * - 0 (OK): todos los pasos obligatorios ejecutados y en PASS completo.
 */
export function exitCodeFor(results) {
  if (!Array.isArray(results) || results.length === 0) {
    return base.EXIT_PRECONDITION;
  }
  if (results.some((r) => r.outcome === base.OUTCOME.FAIL)) {
    return base.EXIT_FAIL;
  }
  if (results.some((r) => r.outcome === base.OUTCOME.SKIP || r.mode === FLOW_D_MODE.AMQP_CONSUMER_ONLY)) {
    return base.EXIT_PRECONDITION;
  }
  return base.EXIT_OK;
}

export function summarize(results) {
  const passed = results.filter((r) => r.outcome === base.OUTCOME.PASS).length;
  const failed = results.filter((r) => r.outcome === base.OUTCOME.FAIL).length;
  const skipped = results.filter((r) => r.outcome === base.OUTCOME.SKIP).length;
  const flowDStep = results.find((r) => r.mode !== undefined);
  const modeNote = flowDStep ? ` · Flujo D: ${flowDStep.mode}` : "";
  const statusTag = exitCodeFor(results) === base.EXIT_OK ? "COMPLETO" : "INCOMPLETO/CON FALLOS";
  return {
    passed,
    failed,
    skipped,
    flowDMode: flowDStep?.mode,
    line: `\n${results.length} paso(s): ${passed} PASS, ${failed} FAIL, ${skipped} SKIP${modeNote} -> ${statusTag}.`,
  };
}
