// Logica pura del runner E2E del Sprint 01 (sin red, sin Docker, sin fs): argumentos, identidades de prueba,
// decodificacion de JWT, reintentos "aun no listo", aserciones y formato del informe.
// El driver con efectos vive en verify-sprint-01-e2e.mjs; aqui todo se prueba con node:test.

export const EXIT_OK = 0;
export const EXIT_FAIL = 1;
export const EXIT_PRECONDITION = 2;

export const NOT_READY_CODES = new Set(["ERR_ENTITLEMENTS_NOT_READY_409", "ERR_SUBSCRIPTION_NOT_READY_409"]);
export const DEFAULT_RETRY_AFTER_SECONDS = 5;
export const MAX_NOT_READY_ATTEMPTS = 6;
export const TRANSIENT_STATUSES = new Set([502, 503, 504]);

export const OUTCOME = Object.freeze({ PASS: "PASS", FAIL: "FAIL", SKIP: "SKIP" });
export const USER_REGISTERED_QUEUES = Object.freeze(["plan.user-registered.queue", "profile.user-registered.queue"]);
export const DEAD_LETTER_QUEUE = "symbiolink.dead-letter.queue";

export const EXPECTED_BASIC_PLAN = Object.freeze({ tier: "BASICO", maxProfiles: 1, maxActiveLinks: 5, price: 0 });
// ms-plan codifica "ilimitado" como -1 (ver ADR-007/Catalogo de planes).
export const EXPECTED_PRO_PLAN = Object.freeze({ tier: "PRO", maxProfiles: 10, maxActiveLinks: -1 });

const HEX_LENGTH = 8;
const DEFAULT_COMPOSE_FILES = Object.freeze(["infra/docker/docker-compose.yml", "infra/docker/docker-compose.e2e.yml"]);
const DEFAULTS = Object.freeze({
  api: "http://localhost:3000",
  web: "http://localhost:4200",
  dockerEvidence: true,
  envFile: "infra/docker/e2e.env",
  timeoutMs: 120_000,
});

const VALUE_FLAGS = new Set(["--api", "--web", "--compose-file", "--env-file", "--timeout-ms"]);

function applyValueFlag(options, flag, value) {
  if (flag === "--api") options.api = value;
  else if (flag === "--web") options.web = value;
  else if (flag === "--env-file") options.envFile = value;
  else if (flag === "--timeout-ms") options.timeoutMs = Number(value);
  else options.composeFiles.push(value);
}

export function parseArgs(argv) {
  const options = { ...DEFAULTS, composeFiles: [] };
  for (let index = 0; index < argv.length; index += 1) {
    const flag = argv[index];
    if (flag === "--skip-docker-evidence") options.dockerEvidence = false;
    else if (VALUE_FLAGS.has(flag)) {
      const value = argv[(index += 1)];
      if (value === undefined) throw new Error(`Falta el valor de ${flag}`);
      applyValueFlag(options, flag, value);
    } else throw new Error(`Argumento desconocido: ${flag}`);
  }
  if (options.composeFiles.length === 0) options.composeFiles = [...DEFAULT_COMPOSE_FILES];
  if (!Number.isInteger(options.timeoutMs) || options.timeoutMs <= 0) throw new Error("--timeout-ms debe ser un entero positivo");
  return options;
}

/** Credenciales de una corrida; el UUID lo inyecta el llamador (crypto.randomUUID) para poder probarlo. */
export function buildRunIdentity(uuid) {
  const tag = uuid.replaceAll("-", "").slice(0, HEX_LENGTH).toLowerCase();
  return {
    email: `e2e-${tag}@symbiolink.test`,
    password: `E2e-Sprint01-${tag}-Pass!`,
    username: `e2e-${tag}`,
    displayName: `E2E ${tag}`,
  };
}

export function decodeJwtPayload(token) {
  const segment = token.split(".")[1];
  if (segment === undefined || segment.length === 0) throw new Error("el access token no tiene payload");
  return JSON.parse(Buffer.from(segment, "base64url").toString("utf8"));
}

export function parseRetryAfterSeconds(header) {
  const seconds = Number(header);
  return Number.isInteger(seconds) && seconds > 0 ? seconds : DEFAULT_RETRY_AFTER_SECONDS;
}

export function isNotReady(status, body) {
  return status === 409 && body !== undefined && NOT_READY_CODES.has(body.code);
}

export function describeProblem(body) {
  if (body === undefined || body === null || typeof body !== "object") return "";
  return ` (${body.code ?? "sin code"}: ${body.detail ?? body.message ?? "sin detalle"})`;
}

export function expectStatus(response, expected, label = "respuesta") {
  if (response.status !== expected) {
    throw new Error(`${label}: se esperaba HTTP ${expected} y llego ${response.status}${describeProblem(response.body)}`);
  }
}

export function expectEqual(actual, expected, label) {
  if (actual !== expected) {
    throw new Error(`${label}: se esperaba ${JSON.stringify(expected)} y llego ${JSON.stringify(actual)}`);
  }
}

export function assertPlan(body, expected) {
  expectEqual(body?.tier, expected.tier, "tier");
  expectEqual(body?.entitlements?.maxProfiles, expected.maxProfiles, "entitlements.maxProfiles");
  expectEqual(body?.entitlements?.maxActiveLinks, expected.maxActiveLinks, "entitlements.maxActiveLinks");
  if (expected.price !== undefined) expectEqual(Number(body?.price), expected.price, "price");
}

/** Salida de `rabbitmqctl list_queues name messages consumers` -> Map(nombre -> {messages, consumers}). */
export function parseQueueList(stdout) {
  const queues = new Map();
  for (const line of stdout.split(/\r?\n/)) {
    const [name, messages, consumers] = line.trim().split(/\s+/);
    if (name && /^\d+$/.test(messages ?? "") && /^\d+$/.test(consumers ?? "")) {
      queues.set(name, { messages: Number(messages), consumers: Number(consumers) });
    }
  }
  return queues;
}

export function assertQueuesDrained(queues) {
  for (const name of USER_REGISTERED_QUEUES) {
    const queue = queues.get(name);
    if (queue === undefined) throw new Error(`la cola ${name} no existe`);
    if (queue.consumers < 1) throw new Error(`la cola ${name} no tiene consumidores`);
    if (queue.messages !== 0) throw new Error(`la cola ${name} conserva ${queue.messages} mensajes sin consumir`);
  }
  const deadLetters = queues.get(DEAD_LETTER_QUEUE)?.messages ?? 0;
  if (deadLetters !== 0) throw new Error(`${DEAD_LETTER_QUEUE} contiene ${deadLetters} mensajes`);
}

export function formatStepLine({ index, name, outcome, detail }) {
  const suffix = detail ? ` -> ${detail}` : "";
  return `[${outcome}] ${String(index).padStart(2, "0")} ${name}${suffix}`;
}

export function summarize(results) {
  const failed = results.filter((result) => result.outcome === OUTCOME.FAIL).length;
  const skipped = results.filter((result) => result.outcome === OUTCOME.SKIP).length;
  return { failed, skipped, line: `\n${results.length} paso(s), ${failed} con fallo, ${skipped} omitido(s).` };
}

export function exitCodeFor(results) {
  return results.some((result) => result.outcome === OUTCOME.FAIL) ? EXIT_FAIL : EXIT_OK;
}
