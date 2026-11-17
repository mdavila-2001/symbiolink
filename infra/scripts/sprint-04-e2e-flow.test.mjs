import assert from "node:assert/strict";
import test from "node:test";
import * as flow from "./sprint-04-e2e-flow.mjs";

const SAMPLE_UUID = "11111111-2222-3333-4444-555555555555";
const OTHER_UUID = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";

function fullCleanQueues() {
  return new Map([
    [flow.PAYMENT_RESULT_QUEUE, { messagesReady: 0, messagesUnacknowledged: 0, messages: 0, consumers: 1 }],
    [flow.USER_MODERATION_QUEUE, { messagesReady: 0, messagesUnacknowledged: 0, messages: 0, consumers: 1 }],
    [flow.TEMPLATE_POLICY_QUEUE, { messagesReady: 0, messagesUnacknowledged: 0, messages: 0, consumers: 1 }],
    [flow.ENTITLEMENTS_CHANGED_QUEUE, { messagesReady: 0, messagesUnacknowledged: 0, messages: 0, consumers: 1 }],
    [flow.DEAD_LETTER_QUEUE, { messagesReady: 0, messagesUnacknowledged: 0, messages: 0, consumers: 0 }],
  ]);
}

test("resolveRabbitPublishConfig reads env overrides and e2e.env credentials without defaults", () => {
  const envContent = "RABBITMQ_USER=svc_user\nRABBITMQ_PASSWORD=svc_secret\nRABBITMQ_VHOST=/symbio\n";
  assert.deepEqual(flow.resolveRabbitPublishConfig(envContent, {}), {
    user: "svc_user",
    password: "svc_secret",
    vhost: "/symbio",
  });
  assert.deepEqual(
    flow.resolveRabbitPublishConfig(envContent, { E2E_RABBIT_USER: "override_u", E2E_RABBIT_PASSWORD: "override_p" }),
    { user: "override_u", password: "override_p", vhost: "/symbio" },
  );
  assert.throws(() => flow.resolveRabbitPublishConfig("RABBITMQ_USER=only_user\n", {}), /Faltan credenciales/);
});

test("buildAdminIdentity formats deterministic admin credentials with ROLE_ADMIN", () => {
  const admin = flow.buildAdminIdentity(SAMPLE_UUID);
  assert.equal(admin.email.startsWith("e2e-admin-11111111"), true);
  assert.equal(admin.role, "ROLE_ADMIN");
  assert.equal(admin.password.includes("E2e-Admin04"), true);
});

test("assertSubscriptionCanceled accepts ACTIVE plan with cancelAtPeriodEnd true and valid date", () => {
  const valid = {
    status: "ACTIVE",
    cancelAtPeriodEnd: true,
    tier: "PRO",
    currentPeriodEnd: "2026-12-15T12:00:00Z",
  };
  assert.doesNotThrow(() => flow.assertSubscriptionCanceled(valid));
  assert.throws(() => flow.assertSubscriptionCanceled({ ...valid, status: "CANCELED" }));
  assert.throws(() => flow.assertSubscriptionCanceled({ ...valid, cancelAtPeriodEnd: false }));
  assert.throws(() => flow.assertSubscriptionCanceled({ ...valid, tier: "BASICO" }));
  assert.throws(() => flow.assertSubscriptionCanceled({ ...valid, currentPeriodEnd: null }));
});

test("assertSubscriptionExpired checks downgrade to BASICO and base entitlements", () => {
  const expired = {
    tier: "BASICO",
    status: "EXPIRED",
    entitlements: { maxProfiles: 1, maxActiveLinks: 5 },
  };
  assert.doesNotThrow(() => flow.assertSubscriptionExpired(expired));
  assert.throws(() => flow.assertSubscriptionExpired({ ...expired, tier: "PRO" }));
  assert.throws(() =>
    flow.assertSubscriptionExpired({ ...expired, entitlements: { maxProfiles: 10, maxActiveLinks: 5 } }),
  );
});

test("assertLinksNormalizedAfterDowngrade verifies <= 5 links and cleared future schedules visible", () => {
  const profile = { links: [{ id: SAMPLE_UUID }, { id: OTHER_UUID }] };
  assert.doesNotThrow(() => flow.assertLinksNormalizedAfterDowngrade(profile, [SAMPLE_UUID, OTHER_UUID]));
  assert.throws(() => flow.assertLinksNormalizedAfterDowngrade({ links: [{ id: SAMPLE_UUID }] }, [SAMPLE_UUID, OTHER_UUID]));
  const sixLinks = Array.from({ length: 6 }, (_, idx) => ({ id: `id-${idx}` }));
  assert.throws(() => flow.assertLinksNormalizedAfterDowngrade({ links: sixLinks }, ["id-0"]));
});

test("assertRefundResponse validates REFUNDED status and paymentId", () => {
  const refundBody = { paymentId: SAMPLE_UUID, status: "REFUNDED" };
  assert.doesNotThrow(() => flow.assertRefundResponse(refundBody, SAMPLE_UUID));
  assert.throws(() => flow.assertRefundResponse(refundBody, OTHER_UUID));
  assert.throws(() => flow.assertRefundResponse({ ...refundBody, status: "SUCCEEDED" }, SAMPLE_UUID));
});

test("assertAccountModeration validates accountId and moderated status", () => {
  const body = { accountId: SAMPLE_UUID, status: "SUSPENDED" };
  assert.doesNotThrow(() => flow.assertAccountModeration(body, SAMPLE_UUID, "SUSPENDED"));
  assert.throws(() => flow.assertAccountModeration(body, OTHER_UUID, "SUSPENDED"));
  assert.throws(() => flow.assertAccountModeration(body, SAMPLE_UUID, "ACTIVE"));
});

test("assertPublicProfileSuspended expects 404 or 410 with mandatory X-Robots-Tag noindex", () => {
  assert.doesNotThrow(() =>
    flow.assertPublicProfileSuspended({ status: 404, headers: new Headers({ "x-robots-tag": "noindex, nofollow" }) }),
  );
  assert.doesNotThrow(() =>
    flow.assertPublicProfileSuspended({ status: 410, headers: { "x-robots-tag": "noindex" } }),
  );
  assert.throws(() => flow.assertPublicProfileSuspended({ status: 200, headers: {} }));
  assert.throws(() => flow.assertPublicProfileSuspended({ status: 404, headers: new Headers() }));
  assert.throws(() =>
    flow.assertPublicProfileSuspended({ status: 404, headers: new Headers({ "x-robots-tag": "all" }) }),
  );
});

test("assertPublicProfileRestored validates username and ACTIVE status", () => {
  const profile = { username: "e2e_user", status: "ACTIVE" };
  assert.doesNotThrow(() => flow.assertPublicProfileRestored(profile, { username: "e2e_user" }));
  assert.throws(() => flow.assertPublicProfileRestored({ ...profile, status: "SUSPENDED" }, { username: "e2e_user" }));
  assert.throws(() => flow.assertPublicProfileRestored(profile, { username: "other_user" }));
});

test("assertTemplateDeactivatedReset checks reset to minimal theme", () => {
  assert.doesNotThrow(() => flow.assertTemplateDeactivatedReset({ themeId: "minimal" }));
  assert.doesNotThrow(() => flow.assertTemplateDeactivatedReset({ templateId: "minimal" }));
  assert.throws(() => flow.assertTemplateDeactivatedReset({ themeId: "creator" }));
});

test("parseSprint04QueueList parses ready, unacknowledged, total and consumers, and rejects malformed records", () => {
  const stdout = [
    `${flow.PAYMENT_RESULT_QUEUE}\t0\t0\t1`,
    `${flow.USER_MODERATION_QUEUE}   1   2   1`,
    `${flow.DEAD_LETTER_QUEUE}\t0\t0\t0`,
    "",
  ].join("\n");
  const parsed = flow.parseSprint04QueueList(stdout);
  assert.deepEqual(parsed.get(flow.PAYMENT_RESULT_QUEUE), {
    messagesReady: 0,
    messagesUnacknowledged: 0,
    messages: 0,
    consumers: 1,
  });
  assert.deepEqual(parsed.get(flow.USER_MODERATION_QUEUE), {
    messagesReady: 1,
    messagesUnacknowledged: 2,
    messages: 3,
    consumers: 1,
  });
  assert.deepEqual(parsed.get(flow.DEAD_LETTER_QUEUE), {
    messagesReady: 0,
    messagesUnacknowledged: 0,
    messages: 0,
    consumers: 0,
  });

  // Registros incompletos o invalidos deben fallar
  assert.throws(() => flow.parseSprint04QueueList(`${flow.PAYMENT_RESULT_QUEUE}\t0\t1`), /incompleto/);
  assert.throws(() => flow.parseSprint04QueueList(`${flow.PAYMENT_RESULT_QUEUE}\t-1\t0\t1`), /inválido/);
  assert.throws(() => flow.parseSprint04QueueList(`${flow.PAYMENT_RESULT_QUEUE}\t0\tabc\t1`), /inválido/);
  assert.throws(() => flow.parseSprint04QueueList(`${flow.PAYMENT_RESULT_QUEUE}\t0\t0\tx`), /inválido/);
});

test("assertSprint04QueuesDrained enforces existence, consumers and zero ready/unacknowledged on all mandatory queues and DLQ", () => {
  // Todas las colas vacias y DLQ sin consumidores pero vacia -> pasa
  assert.doesNotThrow(() => flow.assertSprint04QueuesDrained(fullCleanQueues()));

  // Cola funcional ausente debe fallar
  const missingFunctional = fullCleanQueues();
  missingFunctional.delete(flow.USER_MODERATION_QUEUE);
  assert.throws(() => flow.assertSprint04QueuesDrained(missingFunctional), /no existe/);

  // DLQ ausente debe fallar
  const missingDlq = fullCleanQueues();
  missingDlq.delete(flow.DEAD_LETTER_QUEUE);
  assert.throws(() => flow.assertSprint04QueuesDrained(missingDlq), /no existe/);

  // Mensajes ready > 0 en cola funcional debe fallar
  const readyMsg = fullCleanQueues();
  readyMsg.set(flow.PAYMENT_RESULT_QUEUE, { messagesReady: 1, messagesUnacknowledged: 0, messages: 1, consumers: 1 });
  assert.throws(() => flow.assertSprint04QueuesDrained(readyMsg), /messages_ready=1/);

  // Mensajes unacknowledged > 0 en cola funcional debe fallar
  const unackMsg = fullCleanQueues();
  unackMsg.set(flow.ENTITLEMENTS_CHANGED_QUEUE, { messagesReady: 0, messagesUnacknowledged: 2, messages: 2, consumers: 1 });
  assert.throws(() => flow.assertSprint04QueuesDrained(unackMsg), /messages_unacknowledged=2/);

  // Ambos campos > 0 en cola funcional debe fallar
  const bothMsg = fullCleanQueues();
  bothMsg.set(flow.USER_MODERATION_QUEUE, { messagesReady: 1, messagesUnacknowledged: 3, messages: 4, consumers: 1 });
  assert.throws(() => flow.assertSprint04QueuesDrained(bothMsg), /messages=4/);

  // Cola funcional sin consumidores debe fallar
  const noConsumer = fullCleanQueues();
  noConsumer.set(flow.TEMPLATE_POLICY_QUEUE, { messagesReady: 0, messagesUnacknowledged: 0, messages: 0, consumers: 0 });
  assert.throws(() => flow.assertSprint04QueuesDrained(noConsumer), /consumidores activos/);

  // DLQ con mensajes ready > 0 debe fallar
  const dirtyDlqReady = fullCleanQueues();
  dirtyDlqReady.set(flow.DEAD_LETTER_QUEUE, { messagesReady: 2, messagesUnacknowledged: 0, messages: 2, consumers: 0 });
  assert.throws(() => flow.assertSprint04QueuesDrained(dirtyDlqReady), /DLQ.*messages_ready=2/);

  // DLQ con mensajes unacknowledged > 0 debe fallar
  const dirtyDlqUnack = fullCleanQueues();
  dirtyDlqUnack.set(flow.DEAD_LETTER_QUEUE, { messagesReady: 0, messagesUnacknowledged: 1, messages: 1, consumers: 0 });
  assert.throws(() => flow.assertSprint04QueuesDrained(dirtyDlqUnack), /DLQ.*messages_unacknowledged=1/);
});

test("buildTemplateDeactivatedEvent creates formal AMQP event payload", () => {
  const event = flow.buildTemplateDeactivatedEvent({
    eventId: SAMPLE_UUID,
    templateId: "creator",
    fallbackThemeId: "minimal",
  });
  assert.equal(event.eventId, SAMPLE_UUID);
  assert.equal(event.eventType, "template.deactivated");
  assert.equal(event.payload.templateId, "creator");
  assert.equal(event.payload.fallbackThemeId, "minimal");
});

test("assertSafeDisposableEnvironment allows strict E2E config and blocks evasion attempts", () => {
  const validOptions = {
    envFile: "infra/docker/e2e.env",
    composeFiles: ["infra/docker/docker-compose.yml", "infra/docker/docker-compose.e2e.yml"],
  };
  assert.doesNotThrow(() => flow.assertSafeDisposableEnvironment(validOptions, "e2e-pg"));

  // Evasiones que deben fallar
  assert.throws(() => flow.assertSafeDisposableEnvironment(validOptions, "postgres"));
  assert.throws(() => flow.assertSafeDisposableEnvironment({ ...validOptions, envFile: "prod-e2e.env" }, "e2e-pg"));
  assert.throws(() => flow.assertSafeDisposableEnvironment({ ...validOptions, envFile: ".env" }, "e2e-pg"));
  assert.throws(() =>
    flow.assertSafeDisposableEnvironment({ ...validOptions, composeFiles: ["infra/docker/my-e2e-prod.yml"] }, "e2e-pg"),
  );
});

test("assertDisposablePostgresIdentity validates DB name, private host and non-recovery state", () => {
  assert.doesNotThrow(() => flow.assertDisposablePostgresIdentity("symbiolink_plan_db|172.18.0.2|f", "symbiolink_plan_db"));
  assert.doesNotThrow(() => flow.assertDisposablePostgresIdentity("symbiolink_plan_db|local|false", "symbiolink_plan_db"));
  assert.doesNotThrow(() => flow.assertDisposablePostgresIdentity("symbiolink_identity_db|local|f", "symbiolink_identity_db"));

  // Intentos inseguros / externos
  assert.throws(() => flow.assertDisposablePostgresIdentity("symbiolink_plan_db|54.120.10.5|f", "symbiolink_plan_db"));
  assert.throws(() => flow.assertDisposablePostgresIdentity("other_db|172.18.0.2|f", "symbiolink_plan_db"));
  assert.throws(() => flow.assertDisposablePostgresIdentity("symbiolink_plan_db|172.18.0.2|t", "symbiolink_plan_db"));
  assert.throws(() => flow.assertDisposablePostgresIdentity("symbiolink_plan_db|local|true", "symbiolink_plan_db"));
  assert.throws(() => flow.assertSafeSqlDatabase("neon_shared_db"));
});

test("parseExpiryWorkerCount parses integer output and rejects errors", () => {
  assert.equal(flow.parseExpiryWorkerCount("1"), 1);
  assert.equal(flow.parseExpiryWorkerCount("0\n"), 0);
  assert.equal(flow.parseExpiryWorkerCount("warning line\n2"), 2);
  assert.throws(() => flow.parseExpiryWorkerCount("Traceback (most recent call last):"));
  assert.throws(() => flow.parseExpiryWorkerCount(""));
});

test("exitCodeFor enforces strict Sprint 04 completion rules (PASS=0, FAIL=1, SKIP/AMQP=2)", () => {
  // Todos PASS con REST_E2E -> 0
  assert.equal(
    flow.exitCodeFor([
      { name: "A", outcome: flow.OUTCOME.PASS },
      { name: "D", outcome: flow.OUTCOME.PASS, mode: flow.FLOW_D_MODE.REST_E2E },
    ]),
    flow.EXIT_OK,
  );

  // Al menos un FAIL -> 1 (incluso si hay SKIP)
  assert.equal(
    flow.exitCodeFor([
      { name: "A", outcome: flow.OUTCOME.PASS },
      { name: "B", outcome: flow.OUTCOME.FAIL },
      { name: "C", outcome: flow.OUTCOME.SKIP },
    ]),
    flow.EXIT_FAIL,
  );

  // Cualquier SKIP obligatorio -> 2 (nunca 0)
  assert.equal(
    flow.exitCodeFor([
      { name: "A", outcome: flow.OUTCOME.PASS },
      { name: "D", outcome: flow.OUTCOME.SKIP },
    ]),
    flow.EXIT_PRECONDITION,
  );

  // Flujo D en AMQP_CONSUMER_ONLY -> 2 (incompleto)
  assert.equal(
    flow.exitCodeFor([
      { name: "A", outcome: flow.OUTCOME.PASS },
      { name: "D", outcome: flow.OUTCOME.PASS, mode: flow.FLOW_D_MODE.AMQP_CONSUMER_ONLY },
    ]),
    flow.EXIT_PRECONDITION,
  );

  // Sin resultados -> 2
  assert.equal(flow.exitCodeFor([]), flow.EXIT_PRECONDITION);
});

test("summarize reports counts and Flow D modality clearly", () => {
  const summaryPartial = flow.summarize([
    { name: "A", outcome: flow.OUTCOME.PASS },
    { name: "D", outcome: flow.OUTCOME.SKIP, mode: flow.FLOW_D_MODE.AMQP_CONSUMER_ONLY },
  ]);
  assert.equal(summaryPartial.passed, 1);
  assert.equal(summaryPartial.skipped, 1);
  assert.equal(summaryPartial.line.includes("AMQP_CONSUMER_ONLY"), true);
  assert.equal(summaryPartial.line.includes("INCOMPLETO"), true);
});
