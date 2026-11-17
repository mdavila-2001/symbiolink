// Runner E2E del Sprint 04:
//   node infra/scripts/verify-sprint-04-e2e.mjs [--api http://localhost:3000] [--skip-docker-evidence]
//
// Flujos verificados a traves del API Gateway:
//   A. Ciclo de vida PRO: checkout mensual, cancelacion voluntaria a fin de ciclo, expiracion real y cascada en Profile.
//   B. Reembolso y downgrade: checkout PRO, solicitud de devolucion en ms-payment y degradacion automatica a BASICO.
//   C. Moderacion de cuentas: suspension de cuenta por administrador, bloqueo 401 en Gateway por Redis, 404 noindex en
//      perfil publico y reactivacion exitosa.
//   D. Retiro de plantillas: desactivacion via ms-template REST (REST_E2E) o fallback documentado de consumidor AMQP
//      (AMQP_CONSUMER_ONLY -> marcado como ejecucion incompleta).
//   E. Calidad de mensajeria: verificacion estricta de existencia y drenaje de colas funcionales + DLQ en 0.
//
// Codigos de salida:
//   0 -> Los 4 flujos obligatorios y colas en PASS completo
//   1 -> Al menos un flujo fallo (FAIL)
//   2 -> Precondicion no disponible o ejecucion incompleta (SKIP / AMQP_CONSUMER_ONLY)
// Nunca imprime tokens ni contrasenas.

import { spawnSync } from "node:child_process";
import { createSign, randomUUID } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import * as flow from "./sprint-04-e2e-flow.mjs";

const ROOT_DIR = fileURLToPath(new URL("../../", import.meta.url));
const API_PREFIX = "/api/v1";
const HEALTH_PATH = "/health";
const POLL_MS = 1000;
const EVENTUAL_ATTEMPTS = 20;
const TRANSIENT_ATTEMPTS = 5;
const INITIAL_RETRY_MS = 2000;
const MS_PER_SECOND = 1000;
const KEYS_PRIVATE_PATH = join(ROOT_DIR, "keys", "private.key");

function parseBody(text) {
  try {
    return text.length > 0 ? JSON.parse(text) : undefined;
  } catch {
    return undefined;
  }
}

async function call(api, path, { method = "GET", token, headers = {}, body } = {}) {
  const merged = { ...headers };
  if (token !== undefined) merged.authorization = `Bearer ${token}`;
  if (body !== undefined) merged["content-type"] = "application/json";
  try {
    const res = await fetch(`${api}${API_PREFIX}${path}`, {
      method,
      headers: merged,
      body: body === undefined ? undefined : JSON.stringify(body),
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
  const args = [
    "compose",
    "--env-file",
    options.envFile,
    ...files,
    "--profile",
    "apps",
    "exec",
    "-T",
    service,
    ...command,
  ];
  const result = spawnSync("docker", args, { cwd: ROOT_DIR, encoding: "utf8" });
  if (result.status !== 0) {
    throw new Error(`docker compose exec ${service} fallo: ${result.stderr.trim()}`);
  }
  return result.stdout.trim();
}

function runSafeE2eSql(options, dbName, sqlStatement) {
  const targetService = flow.EXPECTED_E2E_PG_SERVICE;
  flow.assertSafeDisposableEnvironment(options, targetService);
  flow.assertSafeSqlDatabase(dbName);

  const identityRow = composeExec(options, targetService, [
    "psql",
    "-U",
    "postgres",
    "-d",
    dbName,
    "-tAc",
    "SELECT current_database() || '|' || COALESCE(host(inet_server_addr()), 'local') || '|' || pg_is_in_recovery();",
  ]);
  flow.assertDisposablePostgresIdentity(identityRow, dbName);

  return composeExec(options, targetService, [
    "psql",
    "-U",
    "postgres",
    "-d",
    dbName,
    "-v",
    "ON_ERROR_STOP=1",
    "-c",
    sqlStatement,
  ]);
}

async function registerAndLogin(api, identity) {
  const reg = await callWhileWarming(() =>
    call(api, "/auth/register", {
      method: "POST",
      body: { email: identity.email, password: identity.password },
    }),
  );
  flow.expectStatus(reg, 201, "registro");
  const accountId = flow.assertUuid(reg.body?.accountId, "accountId");
  const login = await call(api, "/auth/login", {
    method: "POST",
    body: { email: identity.email, password: identity.password },
  });
  flow.expectStatus(login, 200, "login");
  flow.expectEqual(flow.decodeJwtPayload(login.body.accessToken).sub, accountId, "claim sub");
  return { accountId, accessToken: login.body.accessToken };
}

function signAdminJwtOffline(accountId) {
  if (!existsSync(KEYS_PRIVATE_PATH)) {
    throw new Error(`No se encontro ${KEYS_PRIVATE_PATH} para firmar el token de administrador offline`);
  }
  const privateKey = readFileSync(KEYS_PRIVATE_PATH, "utf8");
  const header = Buffer.from(JSON.stringify({ alg: "RS256", typ: "JWT" })).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const payload = Buffer.from(
    JSON.stringify({
      sub: accountId,
      role: "ROLE_ADMIN",
      iat: now,
      exp: now + 3600,
      jti: randomUUID(),
    }),
  ).toString("base64url");
  const sign = createSign("RSA-SHA256");
  sign.update(`${header}.${payload}`);
  const signature = sign.sign(privateKey, "base64url");
  return `${header}.${payload}.${signature}`;
}

// -----------------------------------------------------------------------------
// FLUJO A: Ciclo de Vida PRO y Expiración (US-12)
// -----------------------------------------------------------------------------

async function flowASetupStep(ctx) {
  ctx.flowA = {};
  const session = await registerAndLogin(ctx.api, ctx.identityA);
  ctx.flowA.accountId = session.accountId;
  ctx.flowA.accessToken = session.accessToken;

  const planRes = await callUntilReady(() => call(ctx.api, "/plans/me", { token: ctx.flowA.accessToken }));
  flow.expectStatus(planRes, 200, "consulta plan inicial");

  const created = await callUntilReady(() =>
    call(ctx.api, "/profiles", {
      method: "POST",
      token: ctx.flowA.accessToken,
      body: { displayName: ctx.identityA.displayName },
    }),
  );
  flow.expectStatus(created, 201, "crear perfil Flujo A");
  ctx.flowA.profileId = flow.assertUuid(created.body?.id, "profileId");

  const claimed = await call(ctx.api, `/profiles/${ctx.flowA.profileId}/claim-username`, {
    method: "POST",
    token: ctx.flowA.accessToken,
    body: { username: ctx.identityA.username },
  });
  flow.expectStatus(claimed, 200, "reclamar username Flujo A");

  const activeLink = await call(ctx.api, `/profiles/${ctx.flowA.profileId}/links`, {
    method: "POST",
    token: ctx.flowA.accessToken,
    body: { title: "Enlace Principal", targetUrl: "https://symbiolink.io/main" },
  });
  flow.expectStatus(activeLink, 201, "crear enlace principal");
  ctx.flowA.linkId = flow.assertUuid(activeLink.body?.id, "linkId");

  const futureLink = await call(ctx.api, `/profiles/${ctx.flowA.profileId}/links`, {
    method: "POST",
    token: ctx.flowA.accessToken,
    body: { title: "Lanzamiento Programado", targetUrl: "https://symbiolink.io/future" },
  });
  flow.expectStatus(futureLink, 201, "crear enlace futuro");
  ctx.flowA.futureLinkId = flow.assertUuid(futureLink.body?.id, "futureLinkId");

  return `cuenta A (${ctx.flowA.accountId.slice(0, 8)}), perfil (@${ctx.identityA.username}) y 2 enlaces`;
}

async function flowACheckoutAndProCapabilitiesStep(ctx) {
  const payload = flow.buildCheckoutPayload({ planCode: flow.PRO_PLAN_CODE, idempotencyKey: randomUUID() });
  const created = await call(ctx.api, "/payments/checkout-sessions", {
    method: "POST",
    token: ctx.flowA.accessToken,
    body: payload,
  });
  ctx.flowA.paymentId = flow.assertCheckoutCreated(created, flow.PRO_PLAN_CODE);

  const outcome = await call(ctx.api, `/payments/${ctx.flowA.paymentId}/mock-outcome`, {
    method: "POST",
    token: ctx.flowA.accessToken,
    body: { outcome: "SUCCEEDED" },
  });
  flow.expectStatus(outcome, 200, "mock-outcome SUCCEEDED");

  await pollUntil(
    () => call(ctx.api, "/plans/me", { token: ctx.flowA.accessToken }),
    (r) => r.status === 200 && r.body?.tier === flow.PRO_PLAN_CODE && r.body?.status === "ACTIVE",
    "convergencia tier PRO",
  );

  await pollUntil(
    () =>
      call(ctx.api, `/profiles/${ctx.flowA.profileId}/branding`, {
        method: "PATCH",
        token: ctx.flowA.accessToken,
        body: { hideBranding: true },
      }),
    (r) => r.status === 200,
    "ocultar marca PRO",
  );

  flow.expectStatus(
    await call(ctx.api, `/profiles/${ctx.flowA.profileId}/template`, {
      method: "PATCH",
      token: ctx.flowA.accessToken,
      body: { themeId: flow.PREMIUM_THEME_ID },
    }),
    200,
    "asignar tema premium PRO",
  );

  flow.expectStatus(
    await call(ctx.api, `/profiles/${ctx.flowA.profileId}/links/${ctx.flowA.linkId}/schedule`, {
      method: "PATCH",
      token: ctx.flowA.accessToken,
      body: flow.buildActiveScheduleWindow(),
    }),
    200,
    "programar enlace activo",
  );

  flow.expectStatus(
    await call(ctx.api, `/profiles/${ctx.flowA.profileId}/links/${ctx.flowA.futureLinkId}/schedule`, {
      method: "PATCH",
      token: ctx.flowA.accessToken,
      body: flow.buildFutureScheduleWindow(),
    }),
    200,
    "programar enlace futuro",
  );

  return `pago ${ctx.flowA.paymentId.slice(0, 8)} exitoso -> marca, tema y programacion PRO activas`;
}

async function flowACancelSubscriptionStep(ctx) {
  const canceled = await call(ctx.api, "/plans/cancel", {
    method: "POST",
    token: ctx.flowA.accessToken,
  });
  flow.expectStatus(canceled, 200, "cancelar suscripcion");
  flow.assertSubscriptionCanceled(canceled.body);

  const plan = await call(ctx.api, "/plans/me", { token: ctx.flowA.accessToken });
  flow.assertSubscriptionCanceled(plan.body);

  return `suscripcion cancel_at_period_end: true (derechos PRO retenidos hasta ${plan.body.currentPeriodEnd})`;
}

async function flowAExpireSubscriptionAndCascadeStep(ctx) {
  if (!ctx.options.dockerEvidence) {
    return { outcome: flow.OUTCOME.SKIP, detail: "--skip-docker-evidence (omite expiracion en e2e-pg)" };
  }

  runSafeE2eSql(
    ctx.options,
    "symbiolink_plan_db",
    `UPDATE plan_core.subscriptions SET current_period_start = NOW() - INTERVAL '31 days', current_period_end = NOW() - INTERVAL '1 day' WHERE account_id = '${ctx.flowA.accountId}';`,
  );

  // Ejecucion directa del worker real de expiracion sin ocultar excepciones
  const workerOutput = composeExec(ctx.options, "ms-plan", [
    "python",
    "-c",
    "import os, django; os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings'); django.setup(); from plans.container import build_subscription_expiry_worker; print(build_subscription_expiry_worker()._expire_once())",
  ]);
  const expiredCount = flow.parseExpiryWorkerCount(workerOutput);

  let workerDetail = `worker expiro ${expiredCount} suscripcion(es)`;
  if (expiredCount === 0) {
    const checkPlan = await call(ctx.api, "/plans/me", { token: ctx.flowA.accessToken });
    if (checkPlan.body?.tier !== "BASICO") {
      throw new Error(
        `El worker _expire_once() retorno 0 y el plan sigue en '${checkPlan.body?.tier ?? "desconocido"}'`,
      );
    }
    workerDetail = "worker background ms-plan-expiry ya habia procesado el vencimiento";
  }

  const expiredPlan = await pollUntil(
    () => call(ctx.api, "/plans/me", { token: ctx.flowA.accessToken }),
    (r) => r.status === 200 && r.body?.tier === "BASICO",
    "downgrade a BASICO tras fin de ciclo",
  );
  flow.assertSubscriptionExpired(expiredPlan.body);

  const publicProfile = await pollUntil(
    () => call(ctx.api, `/public/profiles/${ctx.identityA.username}`),
    (r) =>
      r.status === 200 &&
      r.body?.hideBranding === false &&
      (r.body?.themeId ?? r.body?.templateId) === flow.DEFAULT_FALLBACK_THEME_ID &&
      (r.body?.links ?? []).some((link) => link.id === ctx.flowA.futureLinkId),
    "cascada completa en Profile (marca, minimal y limpieza de programacion)",
  );
  flow.assertLinksNormalizedAfterDowngrade(publicProfile.body, [ctx.flowA.linkId, ctx.flowA.futureLinkId]);

  return `${workerDetail} -> BASICO + cascada Profile verificada (marca, minimal y programacion limpia)`;
}

// -----------------------------------------------------------------------------
// FLUJO B: Reembolso y Downgrade Inmediato (US-17)
// -----------------------------------------------------------------------------

async function flowBRefundAndDowngradeStep(ctx) {
  ctx.flowB = {};
  const session = await registerAndLogin(ctx.api, ctx.identityB);
  ctx.flowB.accountId = session.accountId;
  ctx.flowB.accessToken = session.accessToken;

  const initialPlan = await callUntilReady(() => call(ctx.api, "/plans/me", { token: ctx.flowB.accessToken }));
  flow.expectStatus(initialPlan, 200, "consulta plan inicial Flujo B");

  const payload = flow.buildCheckoutPayload({ planCode: flow.PRO_PLAN_CODE, idempotencyKey: randomUUID() });
  const created = await call(ctx.api, "/payments/checkout-sessions", {
    method: "POST",
    token: ctx.flowB.accessToken,
    body: payload,
  });
  ctx.flowB.paymentId = flow.assertCheckoutCreated(created, flow.PRO_PLAN_CODE);

  await call(ctx.api, `/payments/${ctx.flowB.paymentId}/mock-outcome`, {
    method: "POST",
    token: ctx.flowB.accessToken,
    body: { outcome: "SUCCEEDED" },
  });

  await pollUntil(
    () => call(ctx.api, "/plans/me", { token: ctx.flowB.accessToken }),
    (r) => r.status === 200 && r.body?.tier === flow.PRO_PLAN_CODE,
    "tier PRO activo para cuenta B",
  );

  const latestRes = await call(ctx.api, "/payments/latest?status=SUCCEEDED", {
    token: ctx.flowB.accessToken,
  });
  flow.expectStatus(latestRes, 200, "recuperar ultimo pago SUCCEEDED via /payments/latest");
  flow.expectEqual(latestRes.body?.paymentId, ctx.flowB.paymentId, "paymentId recuperado por /payments/latest");

  const refundRes = await call(ctx.api, `/payments/${ctx.flowB.paymentId}/refund`, {
    method: "POST",
    token: ctx.flowB.accessToken,
  });
  flow.expectStatus(refundRes, 200, "solicitar reembolso");
  flow.assertRefundResponse(refundRes.body, ctx.flowB.paymentId);

  const downgraded = await pollUntil(
    () => call(ctx.api, "/plans/me", { token: ctx.flowB.accessToken }),
    (r) => r.status === 200 && r.body?.tier === "BASICO",
    "downgrade a BASICO tras refund",
  );
  flow.expectEqual(downgraded.body?.tier, "BASICO", "tier restaurado a BASICO tras reembolso");

  return `reembolso ${ctx.flowB.paymentId.slice(0, 8)} confirmado -> payment.refunded procesado -> BASICO`;
}

// -----------------------------------------------------------------------------
// FLUJO C: Moderación Administrativa de Cuentas (US-16)
// -----------------------------------------------------------------------------

async function flowCModerationStep(ctx) {
  ctx.flowC = {};

  const victim = await registerAndLogin(ctx.api, ctx.identityVictim);
  ctx.flowC.victimId = victim.accountId;
  ctx.flowC.victimToken = victim.accessToken;

  const profile = await callUntilReady(() =>
    call(ctx.api, "/profiles", {
      method: "POST",
      token: ctx.flowC.victimToken,
      body: { displayName: ctx.identityVictim.displayName },
    }),
  );
  flow.expectStatus(profile, 201, "perfil victima");
  ctx.flowC.victimProfileId = flow.assertUuid(profile.body?.id, "victimProfileId");

  flow.expectStatus(
    await call(ctx.api, `/profiles/${ctx.flowC.victimProfileId}/claim-username`, {
      method: "POST",
      token: ctx.flowC.victimToken,
      body: { username: ctx.identityVictim.username },
    }),
    200,
    "reclamar username victima",
  );

  const publicBefore = await call(ctx.api, `/public/profiles/${ctx.identityVictim.username}`);
  flow.expectStatus(publicBefore, 200, "lectura publica previa victima");

  let adminToken;
  if (ctx.options.dockerEvidence) {
    const adminUser = await registerAndLogin(ctx.api, ctx.identityAdmin);
    ctx.flowC.adminId = adminUser.accountId;

    runSafeE2eSql(
      ctx.options,
      "symbiolink_identity_db",
      `UPDATE identity_core.accounts SET role = 'ROLE_ADMIN' WHERE id = '${ctx.flowC.adminId}';`,
    );

    const adminLogin = await call(ctx.api, "/auth/login", {
      method: "POST",
      body: { email: ctx.identityAdmin.email, password: ctx.identityAdmin.password },
    });
    flow.expectStatus(adminLogin, 200, "login admin promovido");
    flow.expectEqual(flow.decodeJwtPayload(adminLogin.body.accessToken).role, "ROLE_ADMIN", "role ROLE_ADMIN");
    adminToken = adminLogin.body.accessToken;
  } else {
    adminToken = signAdminJwtOffline(randomUUID());
  }
  ctx.flowC.adminToken = adminToken;

  const suspendRes = await call(ctx.api, `/admin/users/${ctx.flowC.victimId}/suspend`, {
    method: "PATCH",
    token: ctx.flowC.adminToken,
  });
  flow.expectStatus(suspendRes, 200, "suspender cuenta");
  flow.assertAccountModeration(suspendRes.body, ctx.flowC.victimId, "SUSPENDED");

  const blockedReq = await call(ctx.api, "/plans/me", { token: ctx.flowC.victimToken });
  flow.expectStatus(blockedReq, 401, "token de victima revocado en gateway");

  const publicSuspended = await pollUntil(
    () => call(ctx.api, `/public/profiles/${ctx.identityVictim.username}`),
    (r) => r.status === 404 || r.status === 410,
    "perfil publico suspendido 404",
  );
  flow.assertPublicProfileSuspended(publicSuspended);

  const reactivateRes = await call(ctx.api, `/admin/users/${ctx.flowC.victimId}/reactivate`, {
    method: "PATCH",
    token: ctx.flowC.adminToken,
  });
  flow.expectStatus(reactivateRes, 200, "reactivar cuenta");
  flow.assertAccountModeration(reactivateRes.body, ctx.flowC.victimId, "ACTIVE");

  const victimRelogin = await call(ctx.api, "/auth/login", {
    method: "POST",
    body: { email: ctx.identityVictim.email, password: ctx.identityVictim.password },
  });
  flow.expectStatus(victimRelogin, 200, "relogin victima tras reactivacion");

  const publicRestored = await pollUntil(
    () => call(ctx.api, `/public/profiles/${ctx.identityVictim.username}`),
    (r) => r.status === 200,
    "perfil publico restaurado 200",
  );
  const privateRestored = await call(ctx.api, "/profiles", {
    token: victimRelogin.body.accessToken,
  });
  flow.expectStatus(privateRestored, 200, "lectura privada victima tras reactivacion");
  const victimPrivateProfile = Array.isArray(privateRestored.body)
    ? privateRestored.body.find((p) => p.id === ctx.flowC.victimProfileId)
    : undefined;
  flow.assertPublicProfileRestored(
    { ...publicRestored.body, status: victimPrivateProfile?.status },
    { username: ctx.identityVictim.username },
  );

  return "suspension (401 Gateway + 404 noindex publico) y reactivacion (relogin + 200 publico) verificadas";
}

// -----------------------------------------------------------------------------
// FLUJO D: Retiro de Plantillas (US-16 / T-04.10)
// -----------------------------------------------------------------------------

async function flowDTemplateDeactivationStep(ctx) {
  // Flujo A fue degradado a BASICO en A4: preparamos una cuenta PRO y una plantilla unica por corrida
  const userD = await registerAndLogin(ctx.api, ctx.identityD);
  const planD = await callUntilReady(() => call(ctx.api, "/plans/me", { token: userD.accessToken }));
  flow.expectStatus(planD, 200, "consulta plan inicial Flujo D");

  const checkoutPayload = flow.buildCheckoutPayload({ planCode: flow.PRO_PLAN_CODE, idempotencyKey: randomUUID() });
  const checkoutRes = await call(ctx.api, "/payments/checkout-sessions", {
    method: "POST",
    token: userD.accessToken,
    body: checkoutPayload,
  });
  const paymentIdD = flow.assertCheckoutCreated(checkoutRes, flow.PRO_PLAN_CODE);
  flow.expectStatus(
    await call(ctx.api, `/payments/${paymentIdD}/mock-outcome`, {
      method: "POST",
      token: userD.accessToken,
      body: { outcome: "SUCCEEDED" },
    }),
    200,
    "mock-outcome SUCCEEDED Flujo D",
  );
  await pollUntil(
    () => call(ctx.api, "/plans/me", { token: userD.accessToken }),
    (r) => r.status === 200 && r.body?.tier === flow.PRO_PLAN_CODE,
    "tier PRO activo para cuenta D",
  );

  const profileRes = await callUntilReady(() =>
    call(ctx.api, "/profiles", {
      method: "POST",
      token: userD.accessToken,
      body: { displayName: ctx.identityD.displayName },
    }),
  );
  flow.expectStatus(profileRes, 201, "crear perfil Flujo D");
  const profileIdD = flow.assertUuid(profileRes.body?.id, "profileId Flujo D");
  flow.expectStatus(
    await call(ctx.api, `/profiles/${profileIdD}/claim-username`, {
      method: "POST",
      token: userD.accessToken,
      body: { username: ctx.identityD.username },
    }),
    200,
    "reclamar username Flujo D",
  );

  const templateId = `e2e-disp-${randomUUID().slice(0, 8)}`;
  const createdTpl = await call(ctx.api, "/admin/templates", {
    method: "POST",
    token: ctx.flowC.adminToken,
    body: {
      id: templateId,
      name: `E2E Disposable ${templateId}`,
      prototypeId: flow.DEFAULT_FALLBACK_THEME_ID,
      isPremium: false,
    },
  });
  flow.expectStatus(createdTpl, 201, "crear plantilla desechable en ms-template");
  flow.expectStatus(
    await call(ctx.api, `/admin/templates/${templateId}/publish`, {
      method: "PATCH",
      token: ctx.flowC.adminToken,
      body: { isPremium: false },
    }),
    200,
    "publicar plantilla desechable gratuita",
  );
  flow.expectStatus(
    await call(ctx.api, `/admin/templates/${templateId}/publish`, {
      method: "PATCH",
      token: ctx.flowC.adminToken,
      body: { isPremium: true },
    }),
    200,
    "cambiar politica isPremium para emitir template.policy.changed",
  );

  const targetTemplateId = templateId;
  await pollUntil(
    () =>
      call(ctx.api, `/profiles/${profileIdD}/template`, {
        method: "PATCH",
        token: userD.accessToken,
        body: { themeId: targetTemplateId },
      }),
    (r) => r.status === 200,
    "asignar plantilla previa a desactivacion",
  );

  const deactivateHttp = await call(ctx.api, `/admin/templates/${targetTemplateId}/deactivate`, {
    method: "PATCH",
    token: ctx.flowC.adminToken,
  });

  if (deactivateHttp.status === 200) {
    const resetProfile = await pollUntil(
      () => call(ctx.api, `/public/profiles/${ctx.identityD.username}`),
      (r) => r.status === 200 && (r.body?.themeId ?? r.body?.templateId) === flow.DEFAULT_FALLBACK_THEME_ID,
      "reset de plantilla a minimal (REST_E2E)",
    );
    flow.assertTemplateDeactivatedReset(resetProfile.body);
    return {
      outcome: flow.OUTCOME.PASS,
      mode: flow.FLOW_D_MODE.REST_E2E,
      detail: `REST_E2E: desactivacion de ${targetTemplateId} en ms-template y reset a minimal`,
    };
  }

  if (!ctx.options.dockerEvidence) {
    return {
      outcome: flow.OUTCOME.SKIP,
      mode: flow.FLOW_D_MODE.AMQP_CONSUMER_ONLY,
      detail: "ms-template REST no disponible y --skip-docker-evidence activo",
    };
  }

  // Modalidad alternativa explicita: solo prueba el consumidor de ms-profile, NO el endpoint REST
  const eventPayload = flow.buildTemplateDeactivatedEvent({
    eventId: randomUUID(),
    templateId: flow.TEST_DISP_TEMPLATE_ID,
    fallbackThemeId: flow.DEFAULT_FALLBACK_THEME_ID,
  });
  const rabbitAuth = flow.resolveRabbitPublishConfig(readFileSync(join(ROOT_DIR, ctx.options.envFile), "utf8"));
  composeExec(ctx.options, "rabbitmq", [
    "rabbitmqadmin",
    "-u",
    rabbitAuth.user,
    "-p",
    rabbitAuth.password,
    "-V",
    rabbitAuth.vhost,
    "publish",
    "exchange=symbiolink.events.topic",
    "routing_key=template.deactivated",
    `payload=${JSON.stringify(eventPayload)}`,
  ]);

  const resetProfile = await pollUntil(
    () => call(ctx.api, `/public/profiles/${ctx.identityA.username}`),
    (r) => r.status === 200 && (r.body?.themeId ?? r.body?.templateId) === flow.DEFAULT_FALLBACK_THEME_ID,
    "reset de plantilla a minimal (AMQP_CONSUMER_ONLY)",
  );
  flow.assertTemplateDeactivatedReset(resetProfile.body);

  return {
    outcome: flow.OUTCOME.SKIP,
    mode: flow.FLOW_D_MODE.AMQP_CONSUMER_ONLY,
    detail:
      "AMQP_CONSUMER_ONLY (ejecucion parcial): ms-template REST no probado (HTTP " +
      `${deactivateHttp.status ?? deactivateHttp.networkError}); consumidor ms-profile verificado hacia minimal`,
  };
}

// -----------------------------------------------------------------------------
// VERIFICACIÓN ESTRICTA RABBITMQ & DEAD LETTER QUEUE
// -----------------------------------------------------------------------------

function rabbitQueueEvidenceStep(ctx) {
  if (!ctx.options.dockerEvidence) {
    return { outcome: flow.OUTCOME.SKIP, detail: "--skip-docker-evidence" };
  }
  const out = composeExec(ctx.options, "rabbitmq", [
    "rabbitmqctl",
    "list_queues",
    "-p",
    "/symbiolink",
    "--quiet",
    "--no-table-headers",
    "name",
    "messages_ready",
    "messages_unacknowledged",
    "consumers",
  ]);
  const queues = flow.parseSprint04QueueList(out);
  flow.assertSprint04QueuesDrained(queues);
  return "todas las colas del Sprint 04 presentes, ready=0, unacknowledged=0 y DLQ en 0";
}

const STEPS = [
  ["Flujo A1: Registro y perfil base", flowASetupStep],
  ["Flujo A2: Checkout PRO y activacion de capacidades", flowACheckoutAndProCapabilitiesStep],
  ["Flujo A3: Cancelacion voluntaria a fin de ciclo (US-12)", flowACancelSubscriptionStep],
  ["Flujo A4: Fin de ciclo y cascada Profile a BASICO (US-12)", flowAExpireSubscriptionAndCascadeStep],
  ["Flujo B: Reembolso completo y downgrade a BASICO (US-17)", flowBRefundAndDowngradeStep],
  ["Flujo C: Moderacion de cuentas (suspension 401/404 y reactivacion) (US-16)", flowCModerationStep],
  ["Flujo D: Retiro de plantilla y reset a minimal (US-16 / T-04.10)", flowDTemplateDeactivationStep],
  ["RabbitMQ: colas obligatorias del Sprint 04 drenadas y DLQ en 0", rabbitQueueEvidenceStep],
];

async function runStep(name, step, ctx) {
  try {
    const out = await step(ctx);
    if (typeof out === "object" && out !== null) {
      return {
        name,
        outcome: out.outcome ?? flow.OUTCOME.SKIP,
        detail: out.detail ?? out.skip ?? "",
        mode: out.mode,
      };
    }
    return { name, outcome: flow.OUTCOME.PASS, detail: out };
  } catch (error) {
    return {
      name,
      outcome: flow.OUTCOME.FAIL,
      detail: error instanceof Error ? error.message : String(error),
    };
  }
}

async function waitForGateway(api, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      if ((await fetch(`${api}${HEALTH_PATH}`)).ok) return true;
    } catch {
      // esperando stack
    }
    await sleep(INITIAL_RETRY_MS);
  }
  return false;
}

async function main() {
  let options;
  try {
    options = flow.parseArgs(process.argv.slice(2));
  } catch (error) {
    console.error(
      `${error.message}\nUso: node verify-sprint-04-e2e.mjs [--api URL] [--skip-docker-evidence] [--compose-file F]... [--env-file F] [--timeout-ms N]`,
    );
    return flow.EXIT_PRECONDITION;
  }

  console.log(`Sprint 04 · E2E transversal contra ${options.api}\n`);
  if (!(await waitForGateway(options.api, options.timeoutMs))) {
    console.error(`El gateway no respondio en ${options.api}${HEALTH_PATH}.`);
    return flow.EXIT_PRECONDITION;
  }

  const ctx = {
    api: options.api,
    options,
    identityA: flow.buildRunIdentity(randomUUID()),
    identityB: flow.buildRunIdentity(randomUUID()),
    identityVictim: flow.buildRunIdentity(randomUUID()),
    identityAdmin: flow.buildAdminIdentity(randomUUID()),
    identityD: flow.buildRunIdentity(randomUUID()),
  };

  const results = [];
  for (const [name, step] of STEPS) {
    const failed = results.some((r) => r.outcome === flow.OUTCOME.FAIL);
    const res = failed
      ? { name, outcome: flow.OUTCOME.SKIP, detail: "paso previo fallido" }
      : await runStep(name, step, ctx);
    results.push({ ...res, index: results.length + 1 });
    console.log(flow.formatStepLine(results.at(-1)));
  }

  console.log(flow.summarize(results).line);
  return flow.exitCodeFor(results);
}

process.exitCode = await main();
