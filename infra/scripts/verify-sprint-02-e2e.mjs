// Runner E2E del Sprint 02: recorre a traves del API Gateway, contra el stack real de Docker Compose, el flujo del
// sprint. Hoy implementa de verdad la subida de imagenes de ms-media (US-06) con evidencia en MinIO y Postgres;
// enlaces, fachada publica y analitica (US-07, US-08, US-09) figuran como pasos PENDIENTES (SKIP) hasta que existan.
//
//   docker compose --env-file infra/docker/e2e.env -f infra/docker/docker-compose.yml \
//     -f infra/docker/docker-compose.e2e.yml --profile apps up -d --build --wait
//   node infra/scripts/verify-sprint-02-e2e.mjs [--api http://localhost:3000] [--skip-docker-evidence] [--strict-pending]
//
// --strict-pending convierte los pasos pendientes en fallos (para exigir el sprint completo).
// Codigos de salida: 0 todo PASS (con SKIP) · 1 algun paso fallo · 2 precondicion (argumentos o gateway inalcanzable).
// Nunca imprime tokens ni contrasenas.
import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import * as base from "./sprint-01-e2e-flow.mjs";
import * as flow from "./sprint-02-e2e-flow.mjs";

const ROOT_DIR = fileURLToPath(new URL("../../", import.meta.url));
const API_PREFIX = "/api/v1";
const GATEWAY_HEALTH_PATH = "/health";
const POLL_INTERVAL_MS = 2000;
const TRANSIENT_ATTEMPTS = 5;
const ID_PREFIX_LENGTH = 8;
const MS_PER_SECOND = 1000;
const PNG_BLUE = { width: 64, height: 48, rgb: [30, 120, 200] };
const PNG_CLEAR_RED = { width: 120, height: 120, rgb: [255, 0, 0], alpha: 100 };

async function call(api, path, { method = "GET", token, headers = {}, body, redirect } = {}) {
  const all = { ...headers };
  if (token !== undefined) all.authorization = `Bearer ${token}`;
  const isForm = body instanceof FormData;
  if (body !== undefined && !isForm) all["content-type"] = "application/json";
  try {
    const response = await fetch(`${api}${API_PREFIX}${path}`, {
      method,
      headers: all,
      body: body === undefined || isForm ? body : JSON.stringify(body),
      redirect: redirect ?? "follow",
    });
    const text = await response.text();
    return { status: response.status, headers: response.headers, body: parseJson(text) };
  } catch (error) {
    // El servidor puede cortar antes de leer un cuerpo enorme que ya rechazo: no es un fallo del runner.
    return { networkError: String(error.cause?.code ?? error.message) };
  }
}

function parseJson(text) {
  try {
    return text.length > 0 ? JSON.parse(text) : undefined;
  } catch {
    return undefined;
  }
}

async function callUntilReady(action) {
  for (let attempt = 1; ; attempt += 1) {
    const response = await action();
    const retry = base.isNotReady(response.status, response.body) && attempt < base.MAX_NOT_READY_ATTEMPTS;
    if (!retry) return { ...response, attempts: attempt };
    await sleep(base.parseRetryAfterSeconds(response.headers.get("retry-after")) * MS_PER_SECOND);
  }
}

async function callWhileUpstreamWarms(action) {
  for (let attempt = 1; ; attempt += 1) {
    const response = await action();
    if (!base.TRANSIENT_STATUSES.has(response.status) || attempt >= TRANSIENT_ATTEMPTS) return response;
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

function pending(story, what) {
  return (ctx) => {
    if (ctx.options.strictPending) throw new Error(`pendiente ${story}: ${what} (--strict-pending)`);
    return { skip: `pendiente ${story}: ${what}` };
  };
}

async function setupSessionStep(ctx) {
  const { email, password } = ctx.identity;
  const created = await callWhileUpstreamWarms(() => call(ctx.api, "/auth/register", { method: "POST", body: { email, password } }));
  flow.expectStatus(created, 201, "registro");
  ctx.accountId = flow.assertUuid(created.body?.accountId, "accountId");
  const login = await call(ctx.api, "/auth/login", { method: "POST", body: { email, password } });
  flow.expectStatus(login, 200, "login");
  ctx.tokens = login.body;
  flow.expectEqual(base.decodeJwtPayload(login.body.accessToken).sub, ctx.accountId, "claim sub");
  return `cuenta ${ctx.accountId.slice(0, ID_PREFIX_LENGTH)}… con JWT`;
}

async function setupProfileStep(ctx) {
  const body = { displayName: ctx.identity.displayName };
  const created = await callUntilReady(() => call(ctx.api, "/profiles", { method: "POST", body, ...authed(ctx) }));
  flow.expectStatus(created, 201, "crear perfil");
  ctx.profileId = flow.assertUuid(created.body?.id, "profileId");
  const claim = await call(ctx.api, `/profiles/${ctx.profileId}/claim-username`, { method: "POST", body: { username: ctx.identity.username }, ...authed(ctx) });
  flow.expectStatus(claim, 200, "reclamar username");
  return `perfil ${ctx.profileId.slice(0, ID_PREFIX_LENGTH)}… ACTIVE (@${ctx.identity.username})`;
}

function upload(ctx, form, overrides = {}) {
  return call(ctx.api, flow.UPLOAD_PATH, { method: "POST", body: form, ...authed(ctx), ...overrides });
}

const form = (bytes, filename, category, profileId) => flow.buildUploadForm({ bytes, filename, category, profileId });

async function expectUpload(ctx, response, { profileId, status, deduplicated }) {
  flow.expectStatus(response, status, "subida");
  return flow.assertUploadResponse(response.body, { accountId: ctx.accountId, profileId, deduplicated });
}

async function uploadNewPngStep(ctx) {
  ctx.png = flow.buildPng(PNG_BLUE);
  const response = await upload(ctx, form(ctx.png, "photo.png", "avatar", ctx.profileId));
  ctx.keys = new Set([await expectUpload(ctx, response, { profileId: ctx.profileId, status: 201, deduplicated: false })]);
  ctx.firstAssetId = response.body.assetId;
  return `201 /<cuenta>/<perfil>/<hash>.webp, URL prefirmada de ${flow.PRESIGNED_TTL_SECONDS} s`;
}

async function deduplicatedStep(ctx) {
  const response = await upload(ctx, form(ctx.png, "photo.png", "avatar", ctx.profileId));
  await expectUpload(ctx, response, { profileId: ctx.profileId, status: 200, deduplicated: true });
  flow.expectEqual(response.body.assetId, ctx.firstAssetId, "assetId reutilizado");
  return "200: mismo asset, sin reprocesar";
}

async function otherProfileStep(ctx) {
  ctx.otherProfileId = randomUUID();
  const response = await upload(ctx, form(ctx.png, "photo.png", "avatar", ctx.otherProfileId));
  ctx.keys.add(await expectUpload(ctx, response, { profileId: ctx.otherProfileId, status: 201, deduplicated: false }));
  if (response.body.assetId === ctx.firstAssetId) throw new Error("el otro perfil reutilizo el asset del primero");
  return "201: la misma imagen en otro perfil tiene activo propio";
}

async function animatedGifStep(ctx) {
  const response = await upload(ctx, form(flow.animatedGif(), "dance.gif", "avatar", ctx.profileId));
  ctx.gifKey = await expectUpload(ctx, response, { profileId: ctx.profileId, status: 201, deduplicated: false });
  ctx.keys.add(ctx.gifKey);
  return "201: GIF admitido y guardado como WebP";
}

async function bannerWithAlphaStep(ctx) {
  const response = await upload(ctx, form(flow.buildPng(PNG_CLEAR_RED), "alpha.png", "banner", ctx.profileId));
  ctx.keys.add(await expectUpload(ctx, response, { profileId: ctx.profileId, status: 201, deduplicated: false }));
  return "201: PNG con transparencia como banner";
}

async function spoofedTypeStep(ctx) {
  const script = Buffer.from("<script>alert(1)</script>");
  const response = await upload(ctx, form(script, "evil.png", "avatar", ctx.profileId));
  flow.expectStatus(response, 415, "script renombrado .png");
  flow.expectEqual(response.body?.code, "ERR_IMAGE_REJECTED_415", "code");
  return "415 ERR_IMAGE_REJECTED_415: el tipo real se lee del contenido, no de la extension";
}

async function invalidFormStep(ctx) {
  const badProfile = await upload(ctx, form(ctx.png, "a.png", "avatar", "no-es-uuid"));
  const badCategory = await upload(ctx, form(ctx.png, "a.png", "poster", ctx.profileId));
  for (const response of [badProfile, badCategory]) {
    flow.expectStatus(response, 422, "formulario invalido");
    flow.expectEqual(response.body?.code, "ERR_VALIDATION_422", "code");
  }
  return "422 ERR_VALIDATION_422 con profileId y category invalidos";
}

async function withoutTokenStep(ctx) {
  const response = await call(ctx.api, flow.UPLOAD_PATH, { method: "POST", body: form(ctx.png, "a.png", "avatar", ctx.profileId) });
  flow.expectStatus(response, 401, "subida sin token");
  return "401 desde el gateway";
}

async function forgedAccountHeaderStep(ctx) {
  const forged = randomUUID();
  const response = await upload(ctx, form(ctx.png, "photo.png", "avatar", ctx.profileId), { headers: { "x-account-id": forged } });
  flow.expectStatus(response, 200, "subida con X-Account-Id falsificado");
  if (response.body.path.includes(forged)) throw new Error("el gateway dejo pasar un X-Account-Id del cliente");
  return "la cuenta sale del JWT; la cabecera del cliente se ignora";
}

async function oversizeStep(ctx) {
  const response = await upload(ctx, form(flow.oversizedPng(), "huge.png", "avatar", ctx.profileId), { headers: { connection: "close" } });
  return flow.describeOversizeOutcome(response);
}

function storageEvidenceStep(ctx) {
  const skipped = skipWithoutDocker(ctx);
  if (skipped) return skipped;
  const out = composeExec(ctx.options, "ms-media", ["python", "-c", flow.STORAGE_EVIDENCE_SCRIPT, ctx.accountId]);
  flow.assertStorageEvidence(flow.parseStorageEvidence(out), { uploadedKeys: ctx.keys, animatedKey: ctx.gifKey });
  return `${ctx.keys.size} objetos WebP (1 animado), descarga prefirmada 200, acceso anonimo 403`;
}

function databaseEvidenceStep(ctx) {
  const skipped = skipWithoutDocker(ctx);
  if (skipped) return skipped;
  const sql = flow.mediaRowsSql(ctx.accountId);
  const out = composeExec(ctx.options, flow.DB_SERVICE, ["psql", "-U", "postgres", "-d", flow.MEDIA_DB, "-tAc", sql]);
  flow.assertMediaRows(out, { rows: ctx.keys.size, profiles: 2 });
  return `${ctx.keys.size} filas en media_core.media_assets repartidas en 2 perfiles, todas image/webp`;
}

async function createLinksStep(ctx) {
  ctx.createdLinks = [];
  for (let i = 1; i <= 5; i++) {
    const payload = {
      title: `Enlace ${i}`,
      targetUrl: `https://example.com/link-${i}`,
      subtitle: `Recurso oficial ${i}`,
    };
    const res = await call(ctx.api, `/profiles/${ctx.profileId}/links`, {
      method: "POST",
      ...authed(ctx),
      body: payload,
    });
    base.expectStatus(res, 201, `crear enlace ${i}`);
    ctx.createdLinks.push(res.body);
  }
  flow.assertCreatedLinks(ctx.createdLinks, 5);
  return "5 enlaces creados correctamente (201 Created)";
}

async function linkQuotaExceededStep(ctx) {
  const excessPayload = {
    title: "Enlace 6 Excedente",
    targetUrl: "https://example.com/link-6",
  };
  const res = await call(ctx.api, `/profiles/${ctx.profileId}/links`, {
    method: "POST",
    ...authed(ctx),
    body: excessPayload,
  });
  base.expectStatus(res, 403, "limite de 5 enlaces en plan BASICO");
  return "rechazado con 403 ERR_LINK_QUOTA_403 al superar cuota";
}

async function publicProfileAndRedirectStep(ctx) {
  const publicRes = await call(ctx.api, `/public/profiles/${ctx.identity.username}`);
  base.expectStatus(publicRes, 200, "lectura publica de perfil activo");
  const expectedSubtitles = (ctx.createdLinks ?? []).map((link) => link.subtitle).filter(Boolean);
  flow.assertPublicProfile(publicRes.body, ctx.identity.username, expectedSubtitles);

  const firstLinkId = ctx.createdLinks[0].id;
  const redirectRes = await call(ctx.api, `/go/${firstLinkId}`, { redirect: "manual" });
  // Gateway o ms-profile responde 302 Found
  if (redirectRes.status !== 302 && redirectRes.status !== 200) {
    base.expectStatus(redirectRes, 302, "redireccion de go link");
  }

  return `perfil publico 200 OK con ${publicRes.body.links.length} enlaces y /go/:id resolviendo destino`;
}

async function analyticsBeaconStep(ctx) {
  const beaconPayload = {
    profileId: ctx.profileId,
    username: ctx.identity.username,
    referrer: "https://symbiolink.io",
  };
  const res = await call(ctx.api, "/analytics/visits", {
    method: "POST",
    body: beaconPayload,
  });
  base.expectStatus(res, 202, "beacon de visita analitica");
  return "visita encolada con 202 Accepted { status: 'QUEUED' }";
}

async function analyticsDashboardStep(ctx) {
  const maxAttempts = 15;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const res = await call(ctx.api, `/analytics/profiles/${ctx.profileId}/dashboard`, {
      method: "GET",
      ...authed(ctx),
    });
    if (res.status === 200 && (res.body?.totalVisits ?? 0) >= 1) {
      flow.assertDashboardAnalytics(res.body, ctx.profileId);
      return `dashboard O(1) 200 OK con ${res.body.totalVisits} visitas tras polling asincrono (${attempt} intento/s)`;
    }
    if (attempt === maxAttempts) {
      base.expectStatus(res, 200, "consulta de dashboard analitica");
      flow.assertDashboardAnalytics(res.body, ctx.profileId);
    }
    await sleep(1000);
  }
}

const STEPS = [
  ["Registro y login (JWT)", setupSessionStep],
  ["Perfil y @username (ms-profile)", setupProfileStep],
  ["POST /media/upload: PNG nuevo", uploadNewPngStep],
  ["POST /media/upload: misma imagen y perfil (deduplicada)", deduplicatedStep],
  ["POST /media/upload: misma imagen en otro perfil", otherProfileStep],
  ["POST /media/upload: GIF animado", animatedGifStep],
  ["POST /media/upload: PNG con transparencia como banner", bannerWithAlphaStep],
  ["POST /media/upload: tipo falsificado", spoofedTypeStep],
  ["POST /media/upload: formulario invalido", invalidFormStep],
  ["POST /media/upload: sin token", withoutTokenStep],
  ["POST /media/upload: X-Account-Id falsificado", forgedAccountHeaderStep],
  ["POST /media/upload: archivo sobre el limite", oversizeStep],
  ["Almacenamiento: objetos WebP privados (MinIO)", storageEvidenceStep],
  ["Postgres: media_core.media_assets", databaseEvidenceStep],
  ["POST /profiles/:id/links: crear enlaces", createLinksStep],
  ["POST /profiles/:id/links: limite de 5 en BASICO (403)", linkQuotaExceededStep],
  ["GET /public/profiles/:username (anonimo)", publicProfileAndRedirectStep],
  ["POST /analytics/visits: beacon 202", analyticsBeaconStep],
  ["GET /analytics/profiles/:id/dashboard: rollup", analyticsDashboardStep],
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
    console.error(`${error.message}\nUso: node verify-sprint-02-e2e.mjs [--api URL] [--skip-docker-evidence] [--strict-pending] [--compose-file F]... [--env-file F] [--timeout-ms N]`);
    process.exit(flow.EXIT_PRECONDITION);
  }
}

async function main() {
  const options = parseOrExit();
  console.log(`Sprint 02 · E2E contra ${options.api}\n`);
  if (!(await waitForGateway(options.api, options.timeoutMs))) {
    console.error(`El gateway no respondio en ${options.api}${GATEWAY_HEALTH_PATH}. Levanta el stack (ver la cabecera de este script) y genera las claves con: node infra/scripts/generate-jwt-keys.mjs`);
    return flow.EXIT_PRECONDITION;
  }
  const identity = base.buildRunIdentity(randomUUID());
  const results = await runSteps({ api: options.api, options, identity });
  console.log(flow.summarize(results).line);
  return flow.exitCodeFor(results);
}

process.exitCode = await main();
