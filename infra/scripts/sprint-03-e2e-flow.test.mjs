import assert from "node:assert/strict";
import test from "node:test";
import * as flow from "./sprint-03-e2e-flow.mjs";

const SAMPLE_UUID = "11111111-2222-3333-4444-555555555555";
const OTHER_UUID = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";

test("buildCheckoutPayload enforces MONTHLY billing and UUID idempotency key", () => {
  const payload = flow.buildCheckoutPayload({ planCode: "ENTERPRISE", idempotencyKey: SAMPLE_UUID });
  assert.deepEqual(payload, {
    planCode: "ENTERPRISE",
    billingPeriod: "MONTHLY",
    idempotencyKey: SAMPLE_UUID,
  });
});

test("buildActiveScheduleWindow wraps current instant and buildFutureScheduleWindow sits in the future", () => {
  const now = Date.UTC(2026, 10, 15, 20, 0, 0);
  const active = flow.buildActiveScheduleWindow(now);
  const future = flow.buildFutureScheduleWindow(now);

  assert.equal(Date.parse(active.scheduleStart) < now, true);
  assert.equal(Date.parse(active.scheduleEnd) > now, true);
  assert.equal(Date.parse(future.scheduleStart) > now, true);
  assert.equal(Date.parse(future.scheduleEnd) > Date.parse(future.scheduleStart), true);
});

test("assertCheckoutCreated validates 201 contract and returns paymentId", () => {
  const response = {
    status: 201,
    body: {
      paymentId: SAMPLE_UUID,
      planCode: "PRO",
      billingPeriod: "MONTHLY",
      status: "PENDING",
      checkoutUrl: `/dashboard/payments/mock-checkout?payment_id=${SAMPLE_UUID}`,
    },
  };
  assert.equal(flow.assertCheckoutCreated(response, "PRO"), SAMPLE_UUID);
});

test("assertProblem validates status and RFC 9457 error code", () => {
  const res = { status: 403, body: { code: flow.PROBLEM_DIRECT_UPGRADE, detail: "disabled" } };
  assert.doesNotThrow(() => flow.assertProblem(res, 403, flow.PROBLEM_DIRECT_UPGRADE, "upgrade"));
  assert.throws(() => flow.assertProblem({ status: 200, body: {} }, 403, flow.PROBLEM_DIRECT_UPGRADE, "upgrade"));
});

test("assertPublicLinksVisibility checks visible/hidden links, branding and theme", () => {
  const profile = {
    username: "ana_pro",
    hideBranding: true,
    themeId: "creator",
    links: [{ id: SAMPLE_UUID }],
  };
  assert.doesNotThrow(() =>
    flow.assertPublicLinksVisibility(profile, {
      username: "ana_pro",
      hideBranding: true,
      themeId: "creator",
      visibleIds: [SAMPLE_UUID],
      hiddenIds: [OTHER_UUID],
    }),
  );
  assert.throws(() =>
    flow.assertPublicLinksVisibility(profile, {
      username: "ana_pro",
      visibleIds: [OTHER_UUID],
    }),
  );
});

test("assertPastDueRetainsTier checks PAST_DUE status preserving paid tier", () => {
  assert.doesNotThrow(() => flow.assertPastDueRetainsTier({ status: "PAST_DUE", tier: "PRO" }, "PRO"));
  assert.throws(() => flow.assertPastDueRetainsTier({ status: "ACTIVE", tier: "PRO" }, "PRO"));
  assert.throws(() => flow.assertPastDueRetainsTier({ status: "PAST_DUE", tier: "BASICO" }, "PRO"));
});

test("assertPaidMonthUntouched requires ACTIVE, the paid tier and no debt", () => {
  assert.doesNotThrow(() => flow.assertPaidMonthUntouched({ status: "ACTIVE", tier: "PRO", pastDueSince: null }, "PRO"));
  assert.doesNotThrow(() => flow.assertPaidMonthUntouched({ status: "ACTIVE", tier: "PRO" }, "PRO"));
  assert.throws(() => flow.assertPaidMonthUntouched({ status: "PAST_DUE", tier: "PRO" }, "PRO"));
  assert.throws(() => flow.assertPaidMonthUntouched({ status: "ACTIVE", tier: "PRO", pastDueSince: "2026-12-01T00:00:00Z" }, "PRO"));
});

test("assertPastDueFromPeriodEnd requires the debt to start at the period end", () => {
  const due = { status: "PAST_DUE", tier: "PRO", currentPeriodEnd: "2026-12-01T10:00:00Z" };
  assert.doesNotThrow(() => flow.assertPastDueFromPeriodEnd({ ...due, pastDueSince: "2026-12-01T10:00:00.000Z" }, "PRO"));
  assert.throws(() => flow.assertPastDueFromPeriodEnd({ ...due, pastDueSince: "2026-12-03T10:00:00Z" }, "PRO"));
  assert.throws(() => flow.assertPastDueFromPeriodEnd({ ...due, pastDueSince: null }, "PRO"));
});

test("assertRenewedMonth requires ACTIVE and a later period end", () => {
  const renewed = { status: "ACTIVE", tier: "PRO", pastDueSince: null, currentPeriodEnd: "2027-01-02T10:00:00Z" };
  assert.doesNotThrow(() => flow.assertRenewedMonth(renewed, "PRO", "2026-12-01T10:00:00Z"));
  assert.throws(() => flow.assertRenewedMonth(renewed, "PRO", "2027-01-02T10:00:00Z"));
  assert.throws(() => flow.assertRenewedMonth({ ...renewed, status: "PAST_DUE" }, "PRO", "2026-12-01T10:00:00Z"));
});

test("assertPaymentQueuesDrained checks payment consumer queue and DLQ", () => {
  const okQueues = new Map([
    [flow.PAYMENT_RESULT_QUEUE, { messages: 0, consumers: 1 }],
    [flow.DEAD_LETTER_QUEUE, { messages: 0, consumers: 0 }],
  ]);
  assert.doesNotThrow(() => flow.assertPaymentQueuesDrained(okQueues));

  const dirtyQueues = new Map([
    [flow.PAYMENT_RESULT_QUEUE, { messages: 2, consumers: 1 }],
    [flow.DEAD_LETTER_QUEUE, { messages: 0, consumers: 0 }],
  ]);
  assert.throws(() => flow.assertPaymentQueuesDrained(dirtyQueues));
});
