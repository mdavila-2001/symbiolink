// Runner E2E del Sprint 05 (Gateway -> Identity, Profile, Media/MinIO, Plan, Template/MongoDB, Analytics/CQRS, RabbitMQ):
//   node infra/scripts/verify-sprint-05-e2e.mjs [--api http://localhost:3000] [--skip-docker-evidence]
import { spawnSync } from "node:child_process";
import { createPrivateKey, randomUUID, sign } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import * as flow from "./sprint-05-e2e-flow.mjs";

const ROOT_DIR = fileURLToPath(new URL("../../", import.meta.url));
const API_PREFIX = "/api/v1";
const HEALTH_PATH = "/health";
const POLL_MS = 1000;
const EVENTUAL_ATTEMPTS = 25;
const TRANSIENT_ATTEMPTS = 5;
const INITIAL_RETRY_MS = 2000;
const MS_PER_SECOND = 1000;

function parseBody(text) {
  try {
    return text.length > 0 ? JSON.parse(text) : undefined;
  } catch {
    return undefined;
  }
}

async function call(api, path, { method = "GET", token, headers = {}, body, rawBody, redirect = "follow" } = {}) {
  const merged = { ...headers };
  if (token !== undefined) merged.authorization = `Bearer ${token}`;
  if (body !== undefined && rawBody === undefined) merged["content-type"] = "application/json";
  try {
    const res = await fetch(`${api}${API_PREFIX}${path}`, {
      method,
      headers: merged,
      redirect,
      body: rawBody ?? (body === undefined ? undefined : JSON.stringify(body)),
    });
    return { status: res.status, headers: res.headers, body: parseBody(await res.text()) };
  } catch (error) {
    return { networkError: String(error.cause?.code ?? error.message) };
  }
}

async function callUntilReady(action) {
  for (let attempt = 1; ; attempt += 1) {
    const res = await action();
    const retry = flow.isNotReady(res.status, res.body) && attempt < flow.MAX_NOT_READY_ATTEMPTS;
    if (!retry) return res;
    await sleep(flow.parseRetryAfterSeconds(res.headers.get("retry-after")) * MS_PER_SECOND);
  }
}

async function callWhileWarming(action) {
  for (let attempt = 1; ; attempt += 1) {
    const res = await action();
    if (!flow.TRANSIENT_STATUSES.has(res.status) || attempt >= TRANSIENT_ATTEMPTS) return res;
    await sleep(INITIAL_RETRY_MS);
  }
}

async function pollUntil(action, predicate, label) {
  for (let attempt = 1; attempt <= EVENTUAL_ATTEMPTS; attempt += 1) {
    const res = await action();
    if (predicate(res)) return res;
    await sleep(POLL_MS);
  }
  throw new Error(`${label}: no alcanzo el estado esperado tras ${EVENTUAL_ATTEMPTS} intentos`);
}

function composeExec(options, service, command) {
  const files = options.composeFiles.flatMap((file) => ["-f", file]);
  const args = ["compose", "--env-file", options.envFile, ...files, "--profile", "apps", "exec", "-T", service, ...command];
  const result = spawnSync("docker", args, { cwd: ROOT_DIR, encoding: "utf8" });
  if (result.status !== 0) throw new Error(`docker compose exec ${service} fallo: ${result.stderr.trim()}`);
  return result.stdout.trim();
}

function runSafeE2eSql(options, dbName, sql) {
  flow.assertSafeDisposableEnvironment(options, flow.EXPECTED_E2E_PG_SERVICE);
  const identityQuery = "SELECT current_database(), COALESCE(inet_server_addr()::text, 'local'), pg_is_in_recovery();";
  const row = composeExec(options, flow.EXPECTED_E2E_PG_SERVICE, [
    "psql", "-U", "postgres", "-d", dbName, "-t", "-A", "-c", identityQuery,
  ]);
  flow.assertDisposablePostgresIdentity(row, dbName);
  return composeExec(options, flow.EXPECTED_E2E_PG_SERVICE, ["psql", "-U", "postgres", "-d", dbName, "-t", "-A", "-c", sql]);
}

function signAdminJwtOffline(adminAccountId) {
  const keyPath = new URL("../../keys/private.key", import.meta.url);
  if (!existsSync(keyPath)) throw new Error("Falta keys/private.key para firmar JWT admin offline.");
  const key = createPrivateKey(readFileSync(keyPath, "utf8"));
  const header = Buffer.from(JSON.stringify({ alg: "RS256", typ: "JWT" })).toString("base64url");
  const nowSec = Math.floor(Date.now() / 1000);
  const payload = Buffer.from(JSON.stringify({
    sub: adminAccountId,
    role: "ROLE_ADMIN",
    jti: randomUUID(),
    iat: nowSec,
    exp: nowSec + 3600,
    iss: "symbiolink-ms-identity",
  })).toString("base64url");
  const unsigned = `${header}.${payload}`;
  return `${unsigned}.${sign("RSA-SHA256", Buffer.from(unsigned), key).toString("base64url")}`;
}

async function registerAndLogin(api, identity) {
  const reg = await callWhileWarming(() => call(api, "/auth/register", { method: "POST", body: { email: identity.email, password: identity.password } }));
  flow.expectStatus(reg, 201, "registro");
  const accountId = flow.assertUuid(reg.body?.accountId, "accountId");
  const login = await call(api, "/auth/login", { method: "POST", body: { email: identity.email, password: identity.password } });
  flow.expectStatus(login, 200, "login");
  return { accountId, accessToken: login.body.accessToken };
}

async function provisionAdminToken(ctx) {
  if (!ctx.options.dockerEvidence) return signAdminJwtOffline(randomUUID());
  const identity = flow.buildAdminIdentity(randomUUID());
  const adminUser = await registerAndLogin(ctx.api, identity);
  runSafeE2eSql(ctx.options, "symbiolink_identity_db", `UPDATE identity_core.accounts SET role = 'ROLE_ADMIN' WHERE id = '${adminUser.accountId}';`);
  const login = await call(ctx.api, "/auth/login", { method: "POST", body: { email: identity.email, password: identity.password } });
  flow.expectStatus(login, 200, "login admin promovido");
  flow.expectEqual(flow.decodeJwtPayload(login.body.accessToken).role, "ROLE_ADMIN", "role ROLE_ADMIN");
  return login.body.accessToken;
}

async function stepGatewayAndCatalogHealth(ctx) {
  const res = await fetch(`${ctx.api}${HEALTH_PATH}`);
  flow.expectEqual(res.status, 200, "gateway /health");
  const catalogRes = await call(ctx.api, "/templates");
  flow.expectStatus(catalogRes, 200, "GET /templates publico");
  flow.assertPublicTemplateCatalog(catalogRes.body);
  const creatorRes = await call(ctx.api, `/templates/${flow.PREMIUM_THEME_ID}`);
  flow.expectStatus(creatorRes, 200, "GET /templates/creator");
  flow.assertTemplateDetail(creatorRes.body, flow.PREMIUM_THEME_ID, true);
  return `gateway 200 + catalogo publico (${catalogRes.body.length} plantillas)`;
}

async function uploadAndDeduplicateAvatar(ctx) {
  const pngBytes = flow.buildPng({ width: 4, height: 4, rgb: [16, 120, 200] });
  const first = await call(ctx.api, flow.UPLOAD_PATH, {
    method: "POST",
    token: ctx.flowA.accessToken,
    rawBody: flow.buildUploadForm({ bytes: pngBytes, filename: "avatar.png", category: "avatar", profileId: ctx.flowA.profileId }),
  });
  flow.expectStatus(first, 201, "primer upload PNG -> WebP");
  flow.assertUploadResponse(first.body, { accountId: ctx.flowA.accountId, profileId: ctx.flowA.profileId, deduplicated: false });

  const duplicate = await call(ctx.api, flow.UPLOAD_PATH, {
    method: "POST",
    token: ctx.flowA.accessToken,
    rawBody: flow.buildUploadForm({ bytes: pngBytes, filename: "dup.png", category: "avatar", profileId: ctx.flowA.profileId }),
  });
  flow.expectStatus(duplicate, 200, "deduplicacion SHA-256");
  flow.assertUploadResponse(duplicate.body, { accountId: ctx.flowA.accountId, profileId: ctx.flowA.profileId, deduplicated: true });

  const invalid = await call(ctx.api, flow.UPLOAD_PATH, {
    method: "POST",
    token: ctx.flowA.accessToken,
    rawBody: flow.buildUploadForm({ bytes: Buffer.from("not-an-image"), filename: "bad.png", category: "avatar", profileId: ctx.flowA.profileId }),
  });
  flow.assertProblem(invalid, 415, flow.PROBLEM_IMAGE_REJECTED, "magic numbers invalidos");
  return first.body.publicUrl;
}

async function stepFlowACustomizationAndSocials(ctx) {
  ctx.flowA = await registerAndLogin(ctx.api, ctx.identityA);
  ctx.flowB = await registerAndLogin(ctx.api, ctx.identityB);
  const planA = await callUntilReady(() => call(ctx.api, "/plans/me", { token: ctx.flowA.accessToken }));
  flow.expectStatus(planA, 200, "plan inicial Cuenta A");

  const profileRes = await callUntilReady(() =>
    call(ctx.api, "/profiles", { method: "POST", token: ctx.flowA.accessToken, body: { displayName: ctx.identityA.displayName } }),
  );
  flow.expectStatus(profileRes, 201, "crear perfil A");
  ctx.flowA.profileId = flow.assertUuid(profileRes.body?.id, "profileId A");
  flow.expectStatus(
    await call(ctx.api, `/profiles/${ctx.flowA.profileId}/claim-username`, {
      method: "POST", token: ctx.flowA.accessToken, body: { username: ctx.identityA.username },
    }),
    200,
    "reclamar username A",
  );

  const l1 = await call(ctx.api, `/profiles/${ctx.flowA.profileId}/links`, {
    method: "POST", token: ctx.flowA.accessToken, body: { title: "Enlace Destacado", targetUrl: "https://symbiolink.io/destacado" },
  });
  flow.expectStatus(l1, 201, "crear enlace 1");
  ctx.flowA.linkId1 = flow.assertUuid(l1.body?.id, "linkId1");
  const l2 = await call(ctx.api, `/profiles/${ctx.flowA.profileId}/links`, {
    method: "POST", token: ctx.flowA.accessToken, body: { title: "Enlace Secundario", targetUrl: "https://symbiolink.io/secundario" },
  });
  flow.expectStatus(l2, 201, "crear enlace 2");
  ctx.flowA.linkId2 = flow.assertUuid(l2.body?.id, "linkId2");

  const updatedName = `Creator ${ctx.identityA.username}`;
  const updatedBio = "Bio verificada E2E Sprint 05";
  flow.expectStatus(
    await call(ctx.api, `/profiles/${ctx.flowA.profileId}/details`, {
      method: "PATCH", token: ctx.flowA.accessToken, body: { displayName: updatedName, bio: updatedBio },
    }),
    200,
    "actualizar detalles",
  );

  const avatarUrl = await uploadAndDeduplicateAvatar(ctx);
  flow.expectStatus(
    await call(ctx.api, `/profiles/${ctx.flowA.profileId}/avatar`, {
      method: "PATCH", token: ctx.flowA.accessToken, body: { avatarUrl },
    }),
    200,
    "vincular avatarUrl",
  );
  flow.assertProblem(
    await call(ctx.api, `/profiles/${ctx.flowA.profileId}/avatar`, {
      method: "PATCH", token: ctx.flowA.accessToken, body: { avatarUrl: "javascript:alert(1)" },
    }),
    422,
    flow.PROBLEM_VALIDATION,
    "rechazar avatarUrl esquema javascript:",
  );

  const bHeader = await call(ctx.api, `/profiles/${ctx.flowA.profileId}/blocks`, {
    method: "POST", token: ctx.flowA.accessToken,
    body: { type: "HEADER", sortOrder: 0, configuration: JSON.stringify({ heading: "Servicios", body: "Consultoria" }) },
  });
  flow.expectStatus(bHeader, 201, "crear bloque HEADER");
  const bMedia = await call(ctx.api, `/profiles/${ctx.flowA.profileId}/blocks`, {
    method: "POST", token: ctx.flowA.accessToken,
    body: { type: "MEDIA_EMBED", sortOrder: 1, configuration: JSON.stringify({ caption: "Showcase", imageUrl: avatarUrl }) },
  });
  flow.expectStatus(bMedia, 201, "crear bloque MEDIA_EMBED");
  const bContact = await call(ctx.api, `/profiles/${ctx.flowA.profileId}/blocks`, {
    method: "POST", token: ctx.flowA.accessToken,
    body: { type: "CONTACT", sortOrder: 2, configuration: JSON.stringify({ label: "Contacto", email: "hola@symbiolink.io" }) },
  });
  flow.expectStatus(bContact, 201, "crear bloque CONTACT");

  flow.expectStatus(
    await call(ctx.api, `/profiles/${ctx.flowA.profileId}/blocks/${bMedia.body.id}`, {
      method: "PATCH", token: ctx.flowA.accessToken,
      body: { configuration: JSON.stringify({ caption: "Showcase Editado", imageUrl: avatarUrl }) },
    }),
    200,
    "editar bloque MEDIA_EMBED",
  );
  flow.expectStatus(
    await call(ctx.api, `/profiles/${ctx.flowA.profileId}/blocks/reorder`, {
      method: "PUT", token: ctx.flowA.accessToken,
      body: { blockIds: [bContact.body.id, bMedia.body.id, bHeader.body.id] },
    }),
    200,
    "reordenar bloques compuestos",
  );
  flow.expectStatus(
    await call(ctx.api, `/profiles/${ctx.flowA.profileId}/blocks/${bHeader.body.id}`, {
      method: "DELETE", token: ctx.flowA.accessToken,
    }),
    204,
    "eliminar bloque HEADER",
  );

  const socials = [
    { platform: "github", url: "https://github.com/symbiolink-e2e" },
    { platform: "linkedin", url: "https://www.linkedin.com/in/symbiolink-e2e" },
  ];
  const savedSocials = await call(ctx.api, `/profiles/${ctx.flowA.profileId}/social-links`, {
    method: "PUT", token: ctx.flowA.accessToken, body: { socialLinks: socials },
  });
  flow.expectStatus(savedSocials, 200, "guardar social-links");
  flow.assertSocialLinksResponse(savedSocials.body, ctx.flowA.profileId, socials);

  const httpSocial = await call(ctx.api, `/profiles/${ctx.flowA.profileId}/social-links`, {
    method: "PUT", token: ctx.flowA.accessToken, body: { socialLinks: [{ platform: "github", url: "http://github.com/inseguro" }] },
  });
  flow.assertProblem(httpSocial, 422, flow.PROBLEM_VALIDATION, "rechazar URL HTTP insegura");

  const idorSocial = await call(ctx.api, `/profiles/${ctx.flowA.profileId}/social-links`, {
    method: "PUT", token: ctx.flowB.accessToken, body: { socialLinks: socials },
  });
  flow.assertProblem(idorSocial, 403, flow.PROBLEM_PROFILE_ACCESS_DENIED, "anti-IDOR social-links");

  const pub = await call(ctx.api, `/public/profiles/${ctx.identityA.username}`);
  flow.expectStatus(pub, 200, "lectura publica perfil personalizado");
  flow.assertPublicProfileSprint05(pub.body, {
    username: ctx.identityA.username,
    displayName: updatedName,
    bio: updatedBio,
    themeId: flow.DEFAULT_FALLBACK_THEME_ID,
    requireAvatar: true,
    socialLinks: socials,
  });
  flow.expectEqual(pub.body?.blocks?.length, 2, "bloques activos expuestos en perfil publico");
  return `perfil @${ctx.identityA.username} personalizado (WebP dedup + detalles + 2 redes + 2 bloques + anti-IDOR 403)`;
}

async function stepFlowBDynamicTemplatesOutbox(ctx) {
  ctx.adminToken = await provisionAdminToken(ctx);
  const premDeny = await call(ctx.api, `/profiles/${ctx.flowA.profileId}/template`, {
    method: "PATCH", token: ctx.flowA.accessToken, body: { themeId: flow.PREMIUM_THEME_ID },
  });
  flow.assertProblem(premDeny, 403, flow.PROBLEM_TEMPLATE_SELECTION, "BASICO no selecciona template premium");

  const unknownDeny = await call(ctx.api, `/profiles/${ctx.flowA.profileId}/template`, {
    method: "PATCH", token: ctx.flowA.accessToken, body: { themeId: "no-existe-e2e" },
  });
  flow.assertProblem(unknownDeny, 422, flow.PROBLEM_VALIDATION, "template desconocido rechazado");

  const dynamicId = `e2e-s05-${randomUUID().slice(0, 8)}`;
  const created = await call(ctx.api, "/admin/templates", {
    method: "POST",
    token: ctx.adminToken,
    body: { id: dynamicId, name: `E2E Theme ${dynamicId}`, prototypeId: flow.DEFAULT_FALLBACK_THEME_ID, isPremium: false },
  });
  flow.expectStatus(created, 201, "crear template admin dinamico");
  flow.expectStatus(
    await call(ctx.api, `/admin/templates/${dynamicId}/publish`, {
      method: "PATCH", token: ctx.adminToken, body: { isPremium: true },
    }),
    200,
    "publicar template dinamico como premium",
  );

  await pollUntil(
    () => call(ctx.api, `/profiles/${ctx.flowA.profileId}/template`, {
      method: "PATCH", token: ctx.flowA.accessToken, body: { themeId: dynamicId },
    }),
    (r) => r.status === 403 && r.body?.code === flow.PROBLEM_TEMPLATE_SELECTION,
    "sincronizacion template.policy.changed (isPremium=true) hacia ms-profile",
  );

  flow.expectStatus(
    await call(ctx.api, `/admin/templates/${dynamicId}/publish`, {
      method: "PATCH", token: ctx.adminToken, body: { isPremium: false },
    }),
    200,
    "rebajar template dinamico a gratuito",
  );

  // BASICO solo usa los dos temas gratuitos por defecto (minimal y dark): rebajar una plantilla a no premium
  // no la libera para esa cuenta. Se comprueba que sigue rechazada y que el rechazo es el de la regla de BASICO.
  const stillDenied = await call(ctx.api, `/profiles/${ctx.flowA.profileId}/template`, {
    method: "PATCH", token: ctx.flowA.accessToken, body: { themeId: dynamicId },
  });
  flow.assertProblem(stillDenied, 403, flow.PROBLEM_TEMPLATE_SELECTION, "BASICO no usa plantillas fuera de minimal y dark");

  flow.expectStatus(
    await call(ctx.api, `/admin/templates/${dynamicId}/deactivate`, { method: "PATCH", token: ctx.adminToken }),
    200,
    "desactivar template dinamico",
  );
  await pollUntil(
    () => call(ctx.api, `/profiles/${ctx.flowA.profileId}/template`, {
      method: "PATCH", token: ctx.flowA.accessToken, body: { themeId: dynamicId },
    }),
    (r) => r.status === 422 && r.body?.code === flow.PROBLEM_VALIDATION,
    "sincronizacion template.deactivated hacia ms-profile (plantilla inactiva -> 422)",
  );
  return `template '${dynamicId}' publicado premium (403) -> rebajado (BASICO sigue en 403) -> desactivado (422)`;
}

async function stepFlowCAnalyticsCqrs(ctx) {
  for (let i = 0; i < 2; i += 1) {
    const visit = await call(ctx.api, "/analytics/visits", {
      method: "POST",
      body: { profileId: ctx.flowA.profileId, username: ctx.identityA.username, referrer: "https://symbiolink.io/e2e" },
    });
    flow.expectStatus(visit, 202, "POST /analytics/visits 202");
  }
  const click1a = await call(ctx.api, `/go/${ctx.flowA.linkId1}`, { redirect: "manual" });
  const click1b = await call(ctx.api, `/go/${ctx.flowA.linkId1}`, { redirect: "manual" });
  const click2 = await call(ctx.api, `/go/${ctx.flowA.linkId2}`, { redirect: "manual" });
  flow.expectEqual(click1a.status, 302, "redireccion go/link1 #1");
  flow.expectEqual(click1b.status, 302, "redireccion go/link1 #2");
  flow.expectEqual(click2.status, 302, "redireccion go/link2 #1");

  const defaultRange = flow.buildUtcDateRange(flow.DEFAULT_ANALYTICS_DAYS);
  const dashboard = await pollUntil(
    () => call(ctx.api, `/analytics/profiles/${ctx.flowA.profileId}/dashboard`, { token: ctx.flowA.accessToken }),
    (r) =>
      r.status === 200 &&
      (r.body?.totalVisits ?? 0) >= 2 &&
      (r.body?.totalClicks ?? 0) >= 3 &&
      Array.isArray(r.body?.topLinks) &&
      r.body.topLinks.length >= 2,
    "proyeccion CQRS ms-analytics",
  );
  flow.assertAnalyticsDashboard(dashboard.body, {
    profileId: ctx.flowA.profileId,
    from: defaultRange.from,
    to: defaultRange.to,
    expectedDays: flow.DEFAULT_ANALYTICS_DAYS,
    minVisits: 2,
    minClicks: 3,
    topLinkId: ctx.flowA.linkId1,
  });

  const customRange = flow.buildUtcDateRange(flow.CUSTOM_ANALYTICS_DAYS);
  const restrictedRes = await call(
    ctx.api,
    `/analytics/profiles/${ctx.flowA.profileId}/dashboard?from=${customRange.from}&to=${customRange.to}`,
    { token: ctx.flowA.accessToken },
  );
  flow.assertProblem(restrictedRes, 403, flow.PROBLEM_ANALYTICS_PERIOD_RESTRICTED, "BASICO restringido a 7d en servidor");

  const upgradedRes = await call(ctx.api, `/admin/plans/accounts/${ctx.flowA.accountId}`, {
    method: "PATCH", token: ctx.adminToken, body: { tier: flow.PRO_PLAN_CODE },
  });
  flow.expectStatus(upgradedRes, 200, "asignar plan PRO desde /admin/plans/accounts/:id");

  const customDash = await pollUntil(
    () => call(ctx.api, `/analytics/profiles/${ctx.flowA.profileId}/dashboard?from=${customRange.from}&to=${customRange.to}`, {
      token: ctx.flowA.accessToken,
    }),
    (r) => r.status === 200,
    "sincronizacion plan.entitlements.changed (PRO) -> ms-analytics 14d",
  );
  flow.expectEqual(customDash.body?.dailySeries?.length, flow.CUSTOM_ANALYTICS_DAYS, "14 dias UTC tras PRO");

  const secondProfileRes = await pollUntil(
    () => call(ctx.api, "/profiles", { method: "POST", token: ctx.flowA.accessToken, body: { displayName: "Segundo Perfil PRO" } }),
    (r) => r.status === 201,
    "creacion 2do perfil 1:N en PRO",
  );
  flow.assertUuid(secondProfileRes.body?.id, "segundo profileId");

  const overRange = flow.buildUtcDateRange(flow.OVERSIZED_ANALYTICS_DAYS);
  const overRes = await call(
    ctx.api,
    `/analytics/profiles/${ctx.flowA.profileId}/dashboard?from=${overRange.from}&to=${overRange.to}`,
    { token: ctx.flowA.accessToken },
  );
  flow.assertProblem(overRes, 422, flow.PROBLEM_VALIDATION, "rango >90d rechazado");

  const idorAnalytics = await call(ctx.api, `/analytics/profiles/${ctx.flowA.profileId}/dashboard`, { token: ctx.flowB.accessToken });
  flow.assertProblem(idorAnalytics, 403, flow.PROBLEM_PROFILE_ACCESS_DENIED, "anti-IDOR analytics");
  return "visitas 202 + clics 302 -> CQRS 7d/14d contiguo UTC + topLinks + 422 >90d + 403 IDOR";
}

async function stepFlowDAdminTierLimits(ctx) {
  const plansRes = await call(ctx.api, "/plans", { token: ctx.adminToken });
  flow.expectStatus(plansRes, 200, "GET /plans catalogo (requiere sesion)");
  const tiers = Array.isArray(plansRes.body) ? plansRes.body : plansRes.body?.items;
  if (!Array.isArray(tiers) || tiers.length < 3) {
    throw new Error(`catalogo /plans incompleto: ${JSON.stringify(plansRes.body)}`);
  }
  flow.expectStatus(await call(ctx.api, "/plans"), 401, "GET /plans sin token");

  const adminTemplates = await call(ctx.api, "/admin/templates", { token: ctx.adminToken });
  flow.expectStatus(adminTemplates, 200, "GET /admin/templates");
  const patchedDark = await call(ctx.api, "/admin/templates/dark", {
    method: "PATCH", token: ctx.adminToken, body: { name: "Dark Mode" },
  });
  flow.expectStatus(patchedDark, 200, "PATCH /admin/templates/dark");

  const filteredUsers = await call(
    ctx.api,
    `/admin/users?q=${encodeURIComponent(ctx.identityB.email)}&status=ACTIVE`,
    { token: ctx.adminToken },
  );
  flow.expectStatus(filteredUsers, 200, "GET /admin/users con filtro q + status");
  flow.expectEqual(filteredUsers.body?.totalElements >= 1, true, "admin users filtro encuentra identityB");

  const nonAdmin = await call(ctx.api, `/admin/plans/${flow.BASIC_TIER_CODE}/limits`, {
    method: "PATCH", token: ctx.flowB.accessToken, body: { maxProfiles: 1, maxActiveLinks: 7 },
  });
  flow.expectStatus(nonAdmin, 403, "usuario no-admin bloqueado en tier limits");
  if (nonAdmin.body?.code !== undefined) {
    flow.expectEqual(nonAdmin.body.code, flow.PROBLEM_FORBIDDEN, "code 403 no-admin");
  }

  const invalidBody = await call(ctx.api, `/admin/plans/${flow.BASIC_TIER_CODE}/limits`, {
    method: "PATCH", token: ctx.adminToken, body: { maxProfiles: 0, maxActiveLinks: 5 },
  });
  flow.assertProblem(invalidBody, 422, flow.PROBLEM_VALIDATION, "maxProfiles=0 rechazado 422");

  try {
    const edited = await call(ctx.api, `/admin/plans/${flow.BASIC_TIER_CODE}/limits`, {
      method: "PATCH", token: ctx.adminToken, body: { maxProfiles: flow.BASIC_MAX_PROFILES, maxActiveLinks: 7 },
    });
    flow.expectStatus(edited, 200, "PATCH /admin/plans/BASICO/limits");
    flow.assertAdminTierLimitsUpdated(edited.body, { tier: flow.BASIC_TIER_CODE, maxProfiles: 1, maxActiveLinks: 7 });

    await pollUntil(
      () => call(ctx.api, "/plans/me", { token: ctx.flowB.accessToken }),
      (r) => r.status === 200 && r.body?.entitlements?.maxActiveLinks === 7,
      "propagacion nuevo limite maxActiveLinks=7",
    );
  } finally {
    const restored = await call(ctx.api, `/admin/plans/${flow.BASIC_TIER_CODE}/limits`, {
      method: "PATCH",
      token: ctx.adminToken,
      body: { maxProfiles: flow.BASIC_MAX_PROFILES, maxActiveLinks: flow.BASIC_MAX_ACTIVE_LINKS },
    });
    flow.expectStatus(restored, 200, "restauracion limite BASICO a 5 enlaces");
  }
  return "BASICO editado a 7 enlaces -> cascada verificada -> restaurado a 5 enlaces";
}

/** El paso 5 emite un lote de `plan.entitlements.changed` por cuenta BASICO: la cola tarda en drenarse. */
async function waitForQueuesDrained(readQueues) {
  let lastError;
  for (let attempt = 1; attempt <= EVENTUAL_ATTEMPTS; attempt += 1) {
    try {
      flow.assertSprint05QueuesDrained(readQueues());
      return;
    } catch (error) {
      lastError = error;
      await sleep(POLL_MS);
    }
  }
  throw lastError;
}

async function stepRabbitQueuesDrained(ctx) {
  if (!ctx.options.dockerEvidence) {
    return { outcome: flow.OUTCOME.SKIP, detail: "--skip-docker-evidence (omite evidencia RabbitMQ)" };
  }
  const envContent = readFileSync(new URL(`../../${ctx.options.envFile}`, import.meta.url), "utf8");
  const cfg = flow.resolveRabbitPublishConfig(envContent);
  const readQueues = () => flow.parseSprint04QueueList(composeExec(ctx.options, "rabbitmq", [
    "rabbitmqctl", "list_queues", "-p", cfg.vhost, "--quiet", "--no-table-headers", "name", "messages_ready", "messages_unacknowledged", "consumers",
  ]));
  await waitForQueuesDrained(readQueues);
  return "colas Sprint 05 drenadas con consumidores activos y DLQ en 0";
}

async function runStep(index, name, fn) {
  try {
    const out = await fn();
    const res = typeof out === "string" ? { outcome: flow.OUTCOME.PASS, detail: out } : out;
    const entry = { index, name, ...res };
    console.log(flow.formatStepLine(entry));
    return entry;
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    const entry = { index, name, outcome: flow.OUTCOME.FAIL, detail };
    console.log(flow.formatStepLine(entry));
    return entry;
  }
}

async function main() {
  const options = flow.parseArgs(process.argv.slice(2));
  const ctx = {
    api: options.api.replace(/\/+$/, ""),
    options,
    identityA: flow.buildRunIdentity(randomUUID()),
    identityB: flow.buildRunIdentity(randomUUID()),
  };
  const steps = [
    ["1. Salud Gateway & Catalogo Publico Temas", () => stepGatewayAndCatalogHealth(ctx)],
    ["2. Flujo A · Personalizacion, Media WebP y Social Links", () => stepFlowACustomizationAndSocials(ctx)],
    ["3. Flujo B · Politica Dinamica de Templates Outbox", () => stepFlowBDynamicTemplatesOutbox(ctx)],
    ["4. Flujo C · Analiticas CQRS UTC, 202/302 y Anti-IDOR", () => stepFlowCAnalyticsCqrs(ctx)],
    ["5. Flujo D · Edicion Admin de Limites de Nivel", () => stepFlowDAdminTierLimits(ctx)],
    ["6. RabbitMQ · Colas Funcionales Sprint 05 y DLQ", () => stepRabbitQueuesDrained(ctx)],
  ];
  const results = [];
  for (let idx = 0; idx < steps.length; idx += 1) {
    const [name, fn] = steps[idx];
    results.push(await runStep(idx + 1, name, fn));
  }
  console.log(flow.summarize(results).line);
  process.exitCode = flow.exitCodeFor(results);
}

main();
