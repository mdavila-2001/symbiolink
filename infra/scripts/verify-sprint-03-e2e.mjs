// Runner E2E del Sprint 03 (API Gateway -> ms-identity, ms-profile, ms-plan, ms-payment, RabbitMQ):
//   node infra/scripts/verify-sprint-03-e2e.mjs [--api http://localhost:3000] [--skip-docker-evidence]
// Codigos de salida: 0 todo PASS · 1 algun paso fallo · 2 precondicion. Nunca imprime tokens ni contrasenas.
import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { querySafeE2eValue, runSafeE2eSql } from "./e2e-disposable-sql.mjs";
import * as flow from "./sprint-03-e2e-flow.mjs";

const ROOT_DIR = fileURLToPath(new URL("../../", import.meta.url));
const API_PREFIX = "/api/v1";
const HEALTH_PATH = "/health";
const POLL_MS = 1000;
const EVENTUAL_ATTEMPTS = 15;
const TRANSIENT_ATTEMPTS = 5;
const INITIAL_RETRY_MS = 2000;
const MS_PER_SECOND = 1000;
const PLAN_DB = "symbiolink_plan_db";
// Sin acceso a Docker no se puede leer el inbox de ms-plan: se le da este margen para consumir el evento.
const CONSUME_GRACE_MS = 5000;
const EXPIRE_ONCE = "import os, django; os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings'); "
  + "django.setup(); from plans.container import build_subscription_expiry_worker; "
  + "print(build_subscription_expiry_worker()._expire_once())";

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

function authed(ctx) {
  return { token: ctx.accessToken };
}

function composeExec(options, service, command) {
  const files = options.composeFiles.flatMap((file) => ["-f", file]);
  const args = ["compose", "--env-file", options.envFile, ...files, "--profile", "apps", "exec", "-T", service, ...command];
  const result = spawnSync("docker", args, { cwd: ROOT_DIR, encoding: "utf8" });
  if (result.status !== 0) throw new Error(`docker compose exec ${service} fallo: ${result.stderr.trim()}`);
  return result.stdout.trim();
}

async function registerAndLogin(api, identity) {
  const reg = await callWhileWarming(() => call(api, "/auth/register", { method: "POST", body: { email: identity.email, password: identity.password } }));
  flow.expectStatus(reg, 201, "registro");
  const accountId = flow.assertUuid(reg.body?.accountId, "accountId");
  const login = await call(api, "/auth/login", { method: "POST", body: { email: identity.email, password: identity.password } });
  flow.expectStatus(login, 200, "login");
  flow.expectEqual(flow.decodeJwtPayload(login.body.accessToken).sub, accountId, "claim sub");
  return { accountId, accessToken: login.body.accessToken };
}

async function setupIdentityAndProfileStep(ctx) {
  const session = await registerAndLogin(ctx.api, ctx.identity);
  ctx.accountId = session.accountId;
  ctx.accessToken = session.accessToken;
  const planRes = await callUntilReady(() => call(ctx.api, "/plans/me", authed(ctx)));
  flow.expectStatus(planRes, 200, "consulta plan inicial");
  flow.expectEqual(planRes.body?.tier, "BASICO", "plan inicial");
  const created = await callUntilReady(() => call(ctx.api, "/profiles", { method: "POST", ...authed(ctx), body: { displayName: ctx.identity.displayName } }));
  flow.expectStatus(created, 201, "crear perfil");
  ctx.profileId = flow.assertUuid(created.body?.id, "profileId");
  const claimed = await call(ctx.api, `/profiles/${ctx.profileId}/claim-username`, { method: "POST", ...authed(ctx), body: { username: ctx.identity.username } });
  flow.expectStatus(claimed, 200, "reclamar username");
  return `cuenta BASICO, perfil ${ctx.profileId.slice(0, 8)} (@${ctx.identity.username})`;
}

async function realLinksAndPublicSsrStep(ctx) {
  const first = await call(ctx.api, `/profiles/${ctx.profileId}/links`, {
    method: "POST", ...authed(ctx), body: { title: "Portfolio Real", targetUrl: "https://symbiolink.io/portfolio", subtitle: "Enlace visible" },
  });
  flow.expectStatus(first, 201, "crear enlace 1");
  ctx.activeLinkId = flow.assertUuid(first.body?.id, "activeLinkId");
  const second = await call(ctx.api, `/profiles/${ctx.profileId}/links`, {
    method: "POST", ...authed(ctx), body: { title: "Lanzamiento Futuro", targetUrl: "https://symbiolink.io/future", subtitle: "Programable" },
  });
  flow.expectStatus(second, 201, "crear enlace 2");
  ctx.futureLinkId = flow.assertUuid(second.body?.id, "futureLinkId");
  const publicRes = await call(ctx.api, `/public/profiles/${ctx.identity.username}`);
  flow.expectStatus(publicRes, 200, "lectura publica inicial");
  flow.assertPublicLinksVisibility(publicRes.body, { username: ctx.identity.username, visibleIds: [ctx.activeLinkId, ctx.futureLinkId], hideBranding: false });
  return "2 enlaces creados y servidos en /public/profiles/:username";
}

async function proCapabilitiesLockedOnBasicStep(ctx) {
  const schedule = await call(ctx.api, `/profiles/${ctx.profileId}/links/${ctx.activeLinkId}/schedule`, {
    method: "PATCH", ...authed(ctx), body: flow.buildActiveScheduleWindow(),
  });
  flow.assertProblem(schedule, 403, flow.PROBLEM_LINK_SCHEDULE, "schedule BASICO");
  const branding = await call(ctx.api, `/profiles/${ctx.profileId}/branding`, { method: "PATCH", ...authed(ctx), body: { hideBranding: true } });
  flow.assertProblem(branding, 403, flow.PROBLEM_BRANDING_HIDE, "branding BASICO");
  const template = await call(ctx.api, `/profiles/${ctx.profileId}/template`, { method: "PATCH", ...authed(ctx), body: { themeId: flow.PREMIUM_THEME_ID } });
  flow.assertProblem(template, 403, flow.PROBLEM_TEMPLATE_SELECTION, "template BASICO");
  return "403 contextuales verificados (schedule, branding, template)";
}

async function directUpgradeAndWebhookBlockedStep(ctx) {
  const direct = await call(ctx.api, "/plans/upgrade", { method: "POST", ...authed(ctx), body: { targetPlan: flow.PRO_PLAN_CODE } });
  flow.assertProblem(direct, 403, flow.PROBLEM_DIRECT_UPGRADE, "upgrade directo");
  const webhook = await call(ctx.api, "/payments/webhooks/mock", { method: "POST", ...authed(ctx), body: {} });
  flow.expectStatus(webhook, 404, "webhook no expuesto en gateway");
  return "upgrade directo rechazado (403) y webhook bloqueado (404)";
}

async function checkoutProSucceededStep(ctx) {
  const payload = flow.buildCheckoutPayload({ planCode: flow.PRO_PLAN_CODE, idempotencyKey: randomUUID() });
  const created = await call(ctx.api, "/payments/checkout-sessions", { method: "POST", ...authed(ctx), body: payload });
  ctx.paymentId = flow.assertCheckoutCreated(created, flow.PRO_PLAN_CODE);
  const repeated = await call(ctx.api, "/payments/checkout-sessions", { method: "POST", ...authed(ctx), body: payload });
  flow.expectEqual(repeated.body?.paymentId, ctx.paymentId, "idempotencia checkout");
  const intruder = await registerAndLogin(ctx.api, flow.buildRunIdentity(randomUUID()));
  const idor = await call(ctx.api, `/payments/${ctx.paymentId}`, { token: intruder.accessToken });
  flow.expectStatus(idor, 404, "anti-IDOR consulta de pago");
  const outcome = await call(ctx.api, `/payments/${ctx.paymentId}/mock-outcome`, { method: "POST", ...authed(ctx), body: { outcome: "SUCCEEDED" } });
  flow.expectStatus(outcome, 200, "mock-outcome SUCCEEDED");
  const upgraded = await pollUntil(() => call(ctx.api, "/plans/me", authed(ctx)), (r) => r.status === 200 && r.body?.tier === flow.PRO_PLAN_CODE, "plan PRO");
  flow.expectEqual(upgraded.body?.status, "ACTIVE", "estado tras payment.succeeded");
  return `pago ${ctx.paymentId.slice(0, 8)} SUCCEEDED -> tier PRO (anti-IDOR 404 + idempotencia)`;
}

async function proCapabilitiesActiveStep(ctx) {
  await pollUntil(() => call(ctx.api, `/profiles/${ctx.profileId}/branding`, { method: "PATCH", ...authed(ctx), body: { hideBranding: true } }), (r) => r.status === 200, "ocultar marca PRO");
  flow.expectStatus(await call(ctx.api, `/profiles/${ctx.profileId}/template`, { method: "PATCH", ...authed(ctx), body: { themeId: flow.PREMIUM_THEME_ID } }), 200, "template premium PRO");
  flow.expectStatus(await call(ctx.api, `/profiles/${ctx.profileId}/links/${ctx.activeLinkId}/schedule`, { method: "PATCH", ...authed(ctx), body: flow.buildActiveScheduleWindow() }), 200, "programar activo");
  flow.expectStatus(await call(ctx.api, `/profiles/${ctx.profileId}/links/${ctx.futureLinkId}/schedule`, { method: "PATCH", ...authed(ctx), body: flow.buildFutureScheduleWindow() }), 200, "programar futuro");
  const publicRes = await call(ctx.api, `/public/profiles/${ctx.identity.username}`);
  flow.expectStatus(publicRes, 200, "lectura publica PRO");
  flow.assertPublicLinksVisibility(publicRes.body, {
    username: ctx.identity.username, hideBranding: true, themeId: flow.PREMIUM_THEME_ID, visibleIds: [ctx.activeLinkId], hiddenIds: [ctx.futureLinkId],
  });
  return "marca oculta, template premium y filtro de ventana horaria verificados";
}

async function waitUntilPlanConsumed(ctx, paymentId) {
  if (!ctx.options.dockerEvidence) {
    await sleep(CONSUME_GRACE_MS);
    return;
  }
  const inboxRows = `SELECT count(*) FROM plan_infra.inbox_events WHERE payment_id = '${flow.assertUuid(paymentId, "paymentId")}';`;
  await pollUntil(async () => querySafeE2eValue(ctx.options, composeExec, PLAN_DB, inboxRows), (rows) => rows === "1", "ms-plan consume payment.failed");
}

async function failedPaymentWithinPaidMonthStep(ctx) {
  const payload = flow.buildCheckoutPayload({ planCode: flow.PRO_PLAN_CODE, idempotencyKey: randomUUID() });
  const failedPaymentId = flow.assertCheckoutCreated(await call(ctx.api, "/payments/checkout-sessions", { method: "POST", ...authed(ctx), body: payload }), flow.PRO_PLAN_CODE);
  const outcome = await call(ctx.api, `/payments/${failedPaymentId}/mock-outcome`, {
    method: "POST", ...authed(ctx), body: { outcome: "FAILED", failureReason: "mock_declined" },
  });
  flow.expectStatus(outcome, 200, "mock-outcome FAILED");
  await waitUntilPlanConsumed(ctx, failedPaymentId);
  const plan = await call(ctx.api, "/plans/me", authed(ctx));
  flow.expectStatus(plan, 200, "plan tras payment.failed");
  flow.assertPaidMonthUntouched(plan.body, flow.PRO_PLAN_CODE);
  return "cobro fallido con el mes pagado vigente: sigue ACTIVE PRO sin deuda";
}

async function unpaidMonthFallsPastDueStep(ctx) {
  if (!ctx.options.dockerEvidence) return { skip: "--skip-docker-evidence (requiere SQL en e2e-pg)" };
  const accountId = flow.assertUuid(ctx.accountId, "accountId");
  runSafeE2eSql(ctx.options, composeExec, PLAN_DB,
    `UPDATE plan_core.subscriptions SET current_period_start = NOW() - INTERVAL '1 month', current_period_end = NOW() - INTERVAL '1 minute' WHERE account_id = '${accountId}';`);
  composeExec(ctx.options, "ms-plan", ["python", "-c", EXPIRE_ONCE]);
  const pastDue = await pollUntil(() => call(ctx.api, "/plans/me", authed(ctx)), (r) => r.status === 200 && r.body?.status === "PAST_DUE", "estado PAST_DUE");
  flow.assertPastDueFromPeriodEnd(pastDue.body, flow.PRO_PLAN_CODE);
  ctx.overduePeriodEnd = pastDue.body.currentPeriodEnd;
  return `mes pagado vencido sin pago: PAST_DUE desde ${ctx.overduePeriodEnd} conservando PRO`;
}

async function renewDuringGraceStep(ctx) {
  if (ctx.overduePeriodEnd === undefined) return { skip: "sin PAST_DUE previo (--skip-docker-evidence)" };
  const payload = flow.buildCheckoutPayload({ planCode: flow.PRO_PLAN_CODE, idempotencyKey: randomUUID() });
  const renewalId = flow.assertCheckoutCreated(await call(ctx.api, "/payments/checkout-sessions", { method: "POST", ...authed(ctx), body: payload }), flow.PRO_PLAN_CODE);
  flow.expectStatus(await call(ctx.api, `/payments/${renewalId}/mock-outcome`, { method: "POST", ...authed(ctx), body: { outcome: "SUCCEEDED" } }), 200, "mock-outcome renovacion");
  const renewed = await pollUntil(() => call(ctx.api, "/plans/me", authed(ctx)), (r) => r.status === 200 && r.body?.status === "ACTIVE", "renovacion ACTIVE");
  flow.assertRenewedMonth(renewed.body, flow.PRO_PLAN_CODE, ctx.overduePeriodEnd);
  return `renovado durante la gracia: ACTIVE PRO hasta ${renewed.body.currentPeriodEnd}`;
}

function rabbitQueueEvidenceStep(ctx) {
  if (!ctx.options.dockerEvidence) return { skip: "--skip-docker-evidence" };
  const out = composeExec(ctx.options, "rabbitmq", ["rabbitmqctl", "list_queues", "-p", "/symbiolink", "--quiet", "--no-table-headers", "name", "messages", "consumers"]);
  flow.assertPaymentQueuesDrained(flow.parseQueueList(out));
  return "cola plan.payment-result.queue drenada y DLQ en 0";
}

const STEPS = [
  ["Registro, login y perfil base", setupIdentityAndProfileStep],
  ["US-13: enlaces reales en lectura publica", realLinksAndPublicSsrStep],
  ["US-11: capacidades PRO bloqueadas en BASICO (403)", proCapabilitiesLockedOnBasicStep],
  ["T-03.3/T-03.5: upgrade directo 403 y webhook bloqueado", directUpgradeAndWebhookBlockedStep],
  ["US-10: checkout mensual PRO SUCCEEDED + idempotencia + anti-IDOR", checkoutProSucceededStep],
  ["US-11: ocultar marca, template premium y ventana horaria", proCapabilitiesActiveStep],
  ["US-10: pago fallido con el mes pagado vigente no cambia la suscripcion", failedPaymentWithinPaidMonthStep],
  ["US-10: mes pagado vencido sin pago deja PAST_DUE desde su fin conservando PRO", unpaidMonthFallsPastDueStep],
  ["US-10: renovar durante la gracia vuelve a ACTIVE con un mes nuevo", renewDuringGraceStep],
  ["RabbitMQ: plan.payment-result.queue drenada y DLQ en 0", rabbitQueueEvidenceStep],
];

async function runStep(name, step, ctx) {
  try {
    const out = await step(ctx);
    return typeof out === "object" ? { name, outcome: flow.OUTCOME.SKIP, detail: out.skip } : { name, outcome: flow.OUTCOME.PASS, detail: out };
  } catch (error) {
    return { name, outcome: flow.OUTCOME.FAIL, detail: error instanceof Error ? error.message : String(error) };
  }
}

async function waitForGateway(api, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      if ((await fetch(`${api}${HEALTH_PATH}`)).ok) return true;
    } catch {
      // stack aun arrancando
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
    console.error(`${error.message}\nUso: node verify-sprint-03-e2e.mjs [--api URL] [--skip-docker-evidence] [--compose-file F]... [--env-file F] [--timeout-ms N]`);
    return flow.EXIT_PRECONDITION;
  }
  console.log(`Sprint 03 · E2E contra ${options.api}\n`);
  if (!(await waitForGateway(options.api, options.timeoutMs))) {
    console.error(`El gateway no respondio en ${options.api}${HEALTH_PATH}.`);
    return flow.EXIT_PRECONDITION;
  }
  const results = [];
  const ctx = { api: options.api, options, identity: flow.buildRunIdentity(randomUUID()) };
  for (const [name, step] of STEPS) {
    const failed = results.some((r) => r.outcome === flow.OUTCOME.FAIL);
    const res = failed ? { name, outcome: flow.OUTCOME.SKIP, detail: "paso previo fallido" } : await runStep(name, step, ctx);
    results.push({ ...res, index: results.length + 1 });
    console.log(flow.formatStepLine(results.at(-1)));
  }
  console.log(flow.summarize(results).line);
  return flow.exitCodeFor(results);
}

process.exitCode = await main();
