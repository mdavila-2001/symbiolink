// Logica pura del runner E2E del Sprint 03 (sin red, sin Docker, sin fs): contratos de checkout mensual,
// bloqueo de upgrade directo, capacidades PRO en ms-profile, visibilizacion SSR y estado PAST_DUE.
// Reutiliza argumentos, JWT, UUID y formato de informe del Sprint 01/02. Se prueba con node:test.
import * as base from "./sprint-01-e2e-flow.mjs";
import { assertUuid } from "./sprint-02-e2e-flow.mjs";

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
  exitCodeFor,
  expectEqual,
  expectStatus,
  formatStepLine,
  isNotReady,
  parseArgs,
  parseQueueList,
  parseRetryAfterSeconds,
  summarize,
} from "./sprint-01-e2e-flow.mjs";
export { assertUuid } from "./sprint-02-e2e-flow.mjs";

export const PRO_PLAN_CODE = "PRO";
export const ENTERPRISE_PLAN_CODE = "ENTERPRISE";
export const MONTHLY_PERIOD = "MONTHLY";
export const PREMIUM_THEME_ID = "creator";
export const PAYMENT_RESULT_QUEUE = "plan.payment-result.queue";

export const PROBLEM_DIRECT_UPGRADE = "ERR_DIRECT_UPGRADE_DISABLED_403";
export const PROBLEM_LINK_SCHEDULE = "ERR_LINK_SCHEDULE_REJECTED_403";
export const PROBLEM_BRANDING_HIDE = "ERR_BRANDING_HIDE_REJECTED_403";
export const PROBLEM_TEMPLATE_SELECTION = "ERR_TEMPLATE_SELECTION_REJECTED_403";

const ONE_MINUTE_MS = 60_000;
const ONE_HOUR_MS = 3_600_000;
const TWO_HOURS_MS = 7_200_000;

export function buildCheckoutPayload({ planCode = PRO_PLAN_CODE, idempotencyKey }) {
  assertUuid(idempotencyKey, "idempotencyKey");
  return { planCode, billingPeriod: MONTHLY_PERIOD, idempotencyKey };
}

export function buildActiveScheduleWindow(nowMs = Date.now()) {
  return {
    scheduleStart: new Date(nowMs - ONE_MINUTE_MS).toISOString(),
    scheduleEnd: new Date(nowMs + ONE_HOUR_MS).toISOString(),
  };
}

export function buildFutureScheduleWindow(nowMs = Date.now()) {
  return {
    scheduleStart: new Date(nowMs + ONE_HOUR_MS).toISOString(),
    scheduleEnd: new Date(nowMs + TWO_HOURS_MS).toISOString(),
  };
}

export function assertProblem(response, expectedStatus, expectedCode, label) {
  base.expectStatus(response, expectedStatus, label);
  base.expectEqual(response.body?.code, expectedCode, `${label} code`);
}

export function assertCheckoutCreated(response, expectedPlanCode) {
  base.expectStatus(response, 201, `checkout ${expectedPlanCode}`);
  const paymentId = assertUuid(response.body?.paymentId, "paymentId");
  base.expectEqual(response.body?.planCode, expectedPlanCode, "planCode");
  base.expectEqual(response.body?.billingPeriod, MONTHLY_PERIOD, "billingPeriod");
  base.expectEqual(response.body?.status, "PENDING", "payment status");
  if (!String(response.body?.checkoutUrl ?? "").includes(paymentId)) {
    throw new Error(`checkoutUrl no incluye paymentId (${JSON.stringify(response.body?.checkoutUrl)})`);
  }
  return paymentId;
}

export function assertPublicLinksVisibility(profile, expected) {
  base.expectEqual(profile?.username, expected.username, "username publico");
  if (expected.hideBranding !== undefined) {
    base.expectEqual(Boolean(profile?.hideBranding), expected.hideBranding, "hideBranding publico");
  }
  if (expected.themeId !== undefined) {
    base.expectEqual(profile?.themeId ?? profile?.templateId, expected.themeId, "themeId publico");
  }
  const actualIds = new Set((profile?.links ?? []).map((link) => link.id));
  for (const id of expected.visibleIds ?? []) {
    if (!actualIds.has(id)) throw new Error(`el enlace visible ${id} falta en el perfil publico`);
  }
  for (const id of expected.hiddenIds ?? []) {
    if (actualIds.has(id)) throw new Error(`el enlace oculto fuera de ventana ${id} no deberia mostrarse`);
  }
}

export function assertPastDueRetainsTier(planBody, expectedTier) {
  base.expectEqual(planBody?.status, "PAST_DUE", "subscription status");
  base.expectEqual(planBody?.tier, expectedTier, "tier conservado en PAST_DUE");
}

/** Un cobro fallido mientras el mes pagado sigue vigente no cambia nada: la cuenta ya pago ese mes. */
export function assertPaidMonthUntouched(planBody, expectedTier) {
  base.expectEqual(planBody?.status, "ACTIVE", "estado con el mes pagado vigente");
  base.expectEqual(planBody?.tier, expectedTier, "tier con el mes pagado vigente");
  base.expectEqual(planBody?.pastDueSince ?? null, null, "pastDueSince con el mes pagado vigente");
}

/** Al terminar el mes pagado sin un pago nuevo, la deuda corre desde el fin del periodo (fecha de vencimiento). */
export function assertPastDueFromPeriodEnd(planBody, expectedTier) {
  assertPastDueRetainsTier(planBody, expectedTier);
  const since = Date.parse(planBody?.pastDueSince ?? "");
  const due = Date.parse(planBody?.currentPeriodEnd ?? "");
  if (Number.isNaN(since) || since !== due) {
    throw new Error(`pastDueSince (${planBody?.pastDueSince}) debe ser el fin del periodo (${planBody?.currentPeriodEnd})`);
  }
}

/** Renovar durante la gracia vuelve a ACTIVE con un mes nuevo y sin deuda. */
export function assertRenewedMonth(planBody, expectedTier, previousPeriodEnd) {
  assertPaidMonthUntouched(planBody, expectedTier);
  if (!(Date.parse(planBody?.currentPeriodEnd ?? "") > Date.parse(previousPeriodEnd))) {
    throw new Error(`el periodo renovado (${planBody?.currentPeriodEnd}) debe terminar despues de ${previousPeriodEnd}`);
  }
}

export function assertPaymentQueuesDrained(queues) {
  const queue = queues.get(PAYMENT_RESULT_QUEUE);
  if (queue === undefined) throw new Error(`la cola ${PAYMENT_RESULT_QUEUE} no existe`);
  if (queue.consumers < 1) throw new Error(`la cola ${PAYMENT_RESULT_QUEUE} no tiene consumidores`);
  if (queue.messages !== 0) throw new Error(`la cola ${PAYMENT_RESULT_QUEUE} conserva ${queue.messages} mensajes`);
  const deadLetters = queues.get(base.DEAD_LETTER_QUEUE)?.messages ?? 0;
  if (deadLetters !== 0) throw new Error(`${base.DEAD_LETTER_QUEUE} contiene ${deadLetters} mensajes`);
}
