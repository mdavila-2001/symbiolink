#!/usr/bin/env node
// Seeder idempotente de desarrollo local para los 4 integrantes del equipo.
// Crea admin (ROLE_ADMIN), usuario BASICO (@demo-basico) y usuario PRO (@demo-pro) con enlaces,
// avatar WebP en MinIO, redes sociales (si el endpoint ya existe) y actividad de visitas/clics.
// Uso: node infra/scripts/seed-local-dev.mjs [--api http://localhost:3000]
import { randomUUID } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import { pathToFileURL } from "node:url";
import { loadE2eEnv, runCompose } from "./local-stack.mjs";
import {
  decodeJwtPayload,
  expectStatus,
  isNotReady,
  MAX_NOT_READY_ATTEMPTS,
  parseRetryAfterSeconds,
} from "./sprint-01-e2e-flow.mjs";
import { buildPng, buildUploadForm } from "./sprint-02-e2e-flow.mjs";
import { buildCheckoutPayload } from "./sprint-03-e2e-flow.mjs";

const DEFAULT_API = "http://localhost:3000";
const API_PREFIX = "/api/v1";
const CONTENT_TYPE_HEADER = "content-type";
const APPLICATION_JSON = "application/json";
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MS_PER_SECOND = 1000;
const POLL_INTERVAL_MS = 1000;
const POLL_MAX_ATTEMPTS = 25;
const HTTP_OK = 200;
const HTTP_CREATED = 201;
const HTTP_ACCEPTED = 202;
const HTTP_NOT_FOUND = 404;
const HTTP_METHOD_NOT_ALLOWED = 405;
const HTTP_CONFLICT = 409;
const ROLE_ADMIN = "ROLE_ADMIN";
const TIER_PRO = "PRO";
const AVATAR_RGB = Object.freeze({ width: 64, height: 64, rgb: [24, 130, 224] });

const DEMO_SPECS = Object.freeze({
  basico: {
    email: "basico@symbiolink.local",
    passwordEnvFallback: "DemoSymbio!2026",
    targetTier: "BASICO",
    username: "demo-basico",
    displayName: "Demo Basico SymbioLink",
    bio: "Cuenta local Plan BASICO lista para pruebas de estudio, enlaces y SSR.",
    links: [
      { title: "Documentacion del repositorio", targetUrl: "https://github.com/mdavila-2001/symbiolink", subtitle: "Monorepo" },
      { title: "Guia de arquitectura DDD", targetUrl: "https://symbiolink.local/docs/ddd", subtitle: "Cuatro capas" },
    ],
    visitCount: 2,
  },
  pro: {
    email: "pro@symbiolink.local",
    passwordEnvFallback: "DemoSymbio!2026",
    targetTier: TIER_PRO,
    username: "demo-pro",
    displayName: "Demo Pro SymbioLink",
    bio: "Cuenta local Plan PRO con avatar WebP en MinIO, tema creator y analitica activa.",
    themeId: "creator",
    links: [
      { title: "Panel de analitica SymbioLink", targetUrl: "https://symbiolink.local/stats", subtitle: "Rollups UTC" },
      { title: "Catalogo de temas dinamicos", targetUrl: "https://symbiolink.local/themes", subtitle: "MongoDB Atlas / Local" },
      { title: "API Gateway Zero-Trust", targetUrl: "https://symbiolink.local/gateway", subtitle: "NestJS + Redis" },
    ],
    socialLinks: [
      { platform: "github", url: "https://github.com/mdavila-2001" },
      { platform: "linkedin", url: "https://www.linkedin.com/in/symbiolink-demo" },
    ],
    visitCount: 3,
  },
});

const LOCAL_HOSTNAMES = new Set(["localhost", "127.0.0.1", "[::1]"]);

/** El seeder crea cuentas con contraseñas conocidas: solo puede apuntar a un gateway de esta máquina. */
export function assertLocalApi(api) {
  let hostname;
  try {
    hostname = new URL(api).hostname;
  } catch {
    throw new Error(`--api no es una URL valida: ${JSON.stringify(api)}`);
  }
  if (!LOCAL_HOSTNAMES.has(hostname)) {
    throw new Error(`seed-local-dev solo se ejecuta contra localhost; se rechaza el host ${JSON.stringify(hostname)}.`);
  }
  return api;
}

export function parseSeedArgs(argv) {
  const options = { api: DEFAULT_API };
  for (let index = 0; index < argv.length; index += 1) {
    if (argv[index] === "--api" && argv[index + 1]) {
      options.api = assertLocalApi(argv[(index += 1)]);
    } else {
      throw new Error(`Argumento invalido para seed-local-dev: ${argv[index]}`);
    }
  }
  return options;
}

export function buildAdminCredentials(env, fileEnv) {
  const password = env.E2E_ADMIN_PASSWORD ?? fileEnv.E2E_ADMIN_PASSWORD;
  if (password === undefined || password.length === 0) {
    throw new Error("Define E2E_ADMIN_PASSWORD (entorno o infra/docker/e2e.env): no hay contrasena admin por defecto.");
  }
  return {
    email: env.E2E_ADMIN_EMAIL ?? fileEnv.E2E_ADMIN_EMAIL ?? "admin@symbiolink.local",
    password,
  };
}

export function assertValidUuid(value, label) {
  if (typeof value !== "string" || !UUID_PATTERN.test(value)) {
    throw new Error(`${label} no es un UUID valido: ${JSON.stringify(value)}`);
  }
  return value;
}

function parseJsonSafe(raw) {
  try {
    return raw.length > 0 ? JSON.parse(raw) : undefined;
  } catch {
    return undefined;
  }
}

async function apiCall(api, path, { method = "GET", token, body } = {}) {
  const headers = {};
  if (token) headers.authorization = `Bearer ${token}`;
  const isForm = body instanceof FormData;
  if (body !== undefined && !isForm) headers[CONTENT_TYPE_HEADER] = APPLICATION_JSON;
  const response = await fetch(`${api}${API_PREFIX}${path}`, {
    method,
    headers,
    body: body === undefined || isForm ? body : JSON.stringify(body),
  });
  return { status: response.status, headers: response.headers, body: parseJsonSafe(await response.text()) };
}

async function callUntilReady(action) {
  for (let attempt = 1; ; attempt += 1) {
    const res = await action();
    if (!isNotReady(res.status, res.body) || attempt >= MAX_NOT_READY_ATTEMPTS) return res;
    await sleep(parseRetryAfterSeconds(res.headers.get("retry-after")) * MS_PER_SECOND);
  }
}

async function pollUntil(action, predicate, label) {
  for (let attempt = 1; attempt <= POLL_MAX_ATTEMPTS; attempt += 1) {
    const res = await action();
    if (predicate(res)) return res;
    await sleep(POLL_INTERVAL_MS);
  }
  throw new Error(`${label}: tiempo de espera agotado`);
}

async function ensureSession(api, email, password) {
  const reg = await apiCall(api, "/auth/register", { method: "POST", body: { email, password } });
  if (reg.status !== HTTP_CREATED && reg.status !== HTTP_CONFLICT) {
    expectStatus(reg, HTTP_CREATED, `registro ${email}`);
  }
  const login = await apiCall(api, "/auth/login", { method: "POST", body: { email, password } });
  expectStatus(login, HTTP_OK, `login ${email}`);
  const payload = decodeJwtPayload(login.body.accessToken);
  return { accountId: assertValidUuid(payload.sub, "sub"), role: payload.role, token: login.body.accessToken };
}

async function ensureAdmin(api, credentials) {
  let session = await ensureSession(api, credentials.email, credentials.password);
  if (session.role !== ROLE_ADMIN) {
    const sql = `UPDATE identity_core.accounts SET role = '${ROLE_ADMIN}' WHERE id = '${session.accountId}'::uuid;`;
    runCompose(["exec", "-T", "e2e-pg", "psql", "-U", "postgres", "-d", "symbiolink_identity_db", "-c", sql], true);
    session = await ensureSession(api, credentials.email, credentials.password);
    if (session.role !== ROLE_ADMIN) throw new Error("No se pudo verificar ROLE_ADMIN tras promover en DB.");
  }
  return { ...credentials, accountId: session.accountId };
}

export function buildProCheckoutPayload(idempotencyKey) {
  return buildCheckoutPayload({ planCode: TIER_PRO, idempotencyKey });
}

async function ensureProTier(api, token) {
  const current = await callUntilReady(() => apiCall(api, "/plans/me", { token }));
  expectStatus(current, HTTP_OK, "consultar plan");
  if (current.body?.tier === TIER_PRO) return;
  const checkout = await apiCall(api, "/payments/checkout-sessions", {
    method: "POST",
    token,
    body: buildProCheckoutPayload(randomUUID()),
  });
  expectStatus(checkout, HTTP_CREATED, "crear checkout PRO");
  const outcome = await apiCall(api, `/payments/${checkout.body.paymentId}/mock-outcome`, {
    method: "POST",
    token,
    body: { outcome: "SUCCEEDED" },
  });
  expectStatus(outcome, HTTP_OK, "confirmar checkout mock PRO");
  await pollUntil(() => apiCall(api, "/plans/me", { token }), (r) => r.status === HTTP_OK && r.body?.tier === TIER_PRO, "activar PRO");
}

async function ensureProfile(api, token, spec) {
  const list = await apiCall(api, "/profiles", { token });
  expectStatus(list, HTTP_OK, "listar perfiles");
  let profile = Array.isArray(list.body) ? list.body[0] : undefined;
  if (!profile) {
    const created = await callUntilReady(() => apiCall(api, "/profiles", { method: "POST", token, body: { displayName: spec.displayName } }));
    expectStatus(created, HTTP_CREATED, `crear perfil ${spec.username}`);
    profile = created.body;
  }
  if (profile.status !== "ACTIVE") {
    const claimed = await apiCall(api, `/profiles/${profile.id}/claim-username`, { method: "POST", token, body: { username: spec.username } });
    expectStatus(claimed, HTTP_OK, `reclamar @${spec.username}`);
    profile = claimed.body;
  }
  return profile;
}

async function seedLinksAndTraffic(api, token, profileId, spec) {
  const existing = await apiCall(api, `/profiles/${profileId}/links`, { token });
  expectStatus(existing, HTTP_OK, "listar enlaces");
  const links = Array.isArray(existing.body) && existing.body.length > 0 ? existing.body : await createLinks(api, token, profileId, spec.links);
  const dashboard = await pollUntil(() => apiCall(api, `/analytics/profiles/${profileId}/dashboard`, { token }), (r) => r.status === HTTP_OK, "mapping analytics");
  if ((dashboard.body?.totalVisits ?? 0) > 0) return;
  for (let i = 0; i < spec.visitCount; i += 1) {
    const visit = await apiCall(api, "/analytics/visits", { method: "POST", body: { profileId, username: spec.username } });
    if (visit.status !== HTTP_ACCEPTED) expectStatus(visit, HTTP_ACCEPTED, "visita demo");
  }
  if (links[0]?.id) {
    await fetch(`${api}/go/${links[0].id}`, { redirect: "manual" });
  }
}

async function createLinks(api, token, profileId, definitions) {
  const created = [];
  for (const item of definitions) {
    const res = await apiCall(api, `/profiles/${profileId}/links`, { method: "POST", token, body: item });
    expectStatus(res, HTTP_CREATED, `crear enlace ${item.title}`);
    created.push(res.body);
  }
  return created;
}

async function seedProAvatar(api, token, profileId) {
  const form = buildUploadForm({ bytes: buildPng(AVATAR_RGB), filename: "demo-pro.png", category: "avatar", profileId });
  const upload = await apiCall(api, "/media/upload", { method: "POST", token, body: form });
  if (upload.status !== HTTP_OK && upload.status !== HTTP_CREATED) {
    expectStatus(upload, HTTP_CREATED, "subir avatar demo-pro");
  }
  const avatarUpdate = await apiCall(api, `/profiles/${profileId}/avatar`, {
    method: "PATCH",
    token,
    body: { avatarUrl: upload.body.publicUrl },
  });
  expectStatus(avatarUpdate, HTTP_OK, "asignar avatar demo-pro");
}

async function seedProExtras(api, token, profile, spec) {
  await pollUntil(
    () => apiCall(api, `/profiles/${profile.id}/branding`, { method: "PATCH", token, body: { hideBranding: true } }),
    (res) => res.status === HTTP_OK,
    "activar hideBranding PRO en ms-profile",
  );
  const themeUpdate = await apiCall(api, `/profiles/${profile.id}/template`, {
    method: "PATCH",
    token,
    body: { themeId: spec.themeId },
  });
  expectStatus(themeUpdate, HTTP_OK, "aplicar template demo-pro");
  await seedProAvatar(api, token, profile.id);
  const socials = await apiCall(api, `/profiles/${profile.id}/social-links`, {
    method: "PUT",
    token,
    body: { socialLinks: spec.socialLinks },
  });
  if (socials.status === HTTP_NOT_FOUND || socials.status === HTTP_METHOD_NOT_ALLOWED) {
    console.log("[SKIP] PUT /social-links aun no disponible en esta rama.");
    return;
  }
  expectStatus(socials, HTTP_OK, "guardar redes demo-pro");
}

async function seedCreator(api, spec) {
  const session = await ensureSession(api, spec.email, spec.passwordEnvFallback);
  if (spec.targetTier === TIER_PRO) await ensureProTier(api, session.token);
  const profile = await ensureProfile(api, session.token, spec);
  await apiCall(api, `/profiles/${profile.id}/details`, { method: "PATCH", token: session.token, body: { displayName: spec.displayName, bio: spec.bio } });
  await seedLinksAndTraffic(api, session.token, profile.id, spec);
  if (spec.targetTier === TIER_PRO) await seedProExtras(api, session.token, profile, spec);
  return { email: spec.email, tier: spec.targetTier, username: spec.username, profileId: profile.id };
}

export function formatSummaryLines(admin, basico, pro) {
  return [
    "\n=== Entorno local SymbioLink sembrado (idempotente) ===",
    `  ADMIN  (${ROLE_ADMIN}) : ${admin.email} / ${admin.password}`,
    `  BASICO (@${basico.username}) : ${basico.email} / ${DEMO_SPECS.basico.passwordEnvFallback}`,
    `  PRO    (@${pro.username})    : ${pro.email} / ${DEMO_SPECS.pro.passwordEnvFallback}`,
    "  Web SSR/Dashboard     : http://localhost:4200",
    "  API Gateway           : http://localhost:3000/health",
  ];
}

async function main() {
  const { api } = parseSeedArgs(process.argv.slice(2));
  await pollUntil(async () => ({ status: (await fetch(`${api}/health`)).status }), (r) => r.status === HTTP_OK, "gateway /health");
  const adminCreds = buildAdminCredentials(process.env, loadE2eEnv());
  const admin = await ensureAdmin(api, adminCreds);
  const basico = await seedCreator(api, DEMO_SPECS.basico);
  const pro = await seedCreator(api, DEMO_SPECS.pro);
  console.log(formatSummaryLines(admin, basico, pro).join("\n"));
}

const isMain = process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  main().catch((error) => {
    console.error(String(error.message ?? error));
    process.exitCode = 1;
  });
}
