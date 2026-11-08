import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  assertPlan,
  assertQueuesDrained,
  buildRunIdentity,
  decodeJwtPayload,
  EXIT_FAIL,
  EXIT_OK,
  EXPECTED_BASIC_PLAN,
  EXPECTED_PRO_PLAN,
  exitCodeFor,
  expectEqual,
  expectStatus,
  formatStepLine,
  isNotReady,
  OUTCOME,
  parseArgs,
  parseQueueList,
  parseRetryAfterSeconds,
  summarize,
} from "./sprint-01-e2e-flow.mjs";

const FIXED_UUID = "3f2a9c1e-7b4d-4e8a-9d10-0123456789ab";

function fakeJwt(payload) {
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
  return `${encode({ alg: "RS256" })}.${encode(payload)}.signature`;
}

describe("parseArgs", () => {
  it("applies defaults, including both compose files", () => {
    const options = parseArgs([]);
    assert.equal(options.api, "http://localhost:3000");
    assert.equal(options.dockerEvidence, true);
    assert.deepEqual(options.composeFiles, ["infra/docker/docker-compose.yml", "infra/docker/docker-compose.e2e.yml"]);
  });

  it("replaces the default compose files when --compose-file is repeated", () => {
    const options = parseArgs(["--compose-file", "a.yml", "--compose-file", "b.yml", "--api", "http://gw:3000"]);
    assert.deepEqual(options.composeFiles, ["a.yml", "b.yml"]);
    assert.equal(options.api, "http://gw:3000");
  });

  it("disables the docker evidence on request", () => {
    assert.equal(parseArgs(["--skip-docker-evidence"]).dockerEvidence, false);
  });

  it("rejects unknown flags, missing values and bad timeouts", () => {
    assert.throws(() => parseArgs(["--nope"]), /desconocido/);
    assert.throws(() => parseArgs(["--api"]), /Falta el valor/);
    assert.throws(() => parseArgs(["--timeout-ms", "abc"]), /entero positivo/);
  });
});

describe("buildRunIdentity", () => {
  const identity = buildRunIdentity(FIXED_UUID);

  it("is deterministic for a given uuid", () => {
    assert.deepEqual(identity, buildRunIdentity(FIXED_UUID));
    assert.equal(identity.email, "e2e-3f2a9c1e@symbiolink.test");
  });

  it("satisfies the username, email and password policies of the services", () => {
    assert.match(identity.username, /^[a-z0-9_-]{3,30}$/);
    assert.match(identity.email, /^[^@\s]+@[^@\s]+\.[^@\s]+$/);
    assert.ok(identity.password.length >= 14);
  });
});

describe("decodeJwtPayload", () => {
  it("decodes the base64url payload", () => {
    const payload = { sub: "acc-1", jti: "jti-1", role: "ROLE_USER", exp: 1 };
    assert.deepEqual(decodeJwtPayload(fakeJwt(payload)), payload);
  });

  it("fails when the token has no payload segment", () => {
    assert.throws(() => decodeJwtPayload("solo-una-parte"), /payload/);
  });
});

describe("parseRetryAfterSeconds", () => {
  it("reads a positive integer", () => {
    assert.equal(parseRetryAfterSeconds("7"), 7);
  });

  it("falls back to 5 seconds when the header is missing or invalid", () => {
    for (const value of [null, undefined, "abc", "0", "-3", "1.5"]) {
      assert.equal(parseRetryAfterSeconds(value), 5);
    }
  });
});

describe("isNotReady", () => {
  it("is true only for a 409 with a not-ready code", () => {
    assert.equal(isNotReady(409, { code: "ERR_ENTITLEMENTS_NOT_READY_409" }), true);
    assert.equal(isNotReady(409, { code: "ERR_SUBSCRIPTION_NOT_READY_409" }), true);
    assert.equal(isNotReady(409, { code: "ERR_USERNAME_TAKEN_409" }), false);
    assert.equal(isNotReady(200, { code: "ERR_ENTITLEMENTS_NOT_READY_409" }), false);
    assert.equal(isNotReady(409, undefined), false);
  });
});

describe("assertions", () => {
  it("expectStatus reports expected, actual and the problem code", () => {
    assert.throws(
      () => expectStatus({ status: 403, body: { code: "ERR_PROFILE_QUOTA_403", detail: "limite" } }, 201, "crear perfil"),
      /crear perfil: se esperaba HTTP 201 y llego 403 \(ERR_PROFILE_QUOTA_403: limite\)/,
    );
    assert.doesNotThrow(() => expectStatus({ status: 201 }, 201));
  });

  it("expectEqual names the compared value", () => {
    assert.throws(() => expectEqual("PRO", "BASICO", "tier"), /tier: se esperaba "BASICO" y llego "PRO"/);
  });

  it("assertPlan accepts the BASICO and PRO contracts (unlimited links = -1)", () => {
    const basic = { tier: "BASICO", price: "0.00", entitlements: { maxProfiles: 1, maxActiveLinks: 5 } };
    const pro = { tier: "PRO", price: "9.99", entitlements: { maxProfiles: 10, maxActiveLinks: -1 } };
    assert.doesNotThrow(() => assertPlan(basic, EXPECTED_BASIC_PLAN));
    assert.doesNotThrow(() => assertPlan(pro, EXPECTED_PRO_PLAN));
    assert.throws(() => assertPlan(pro, EXPECTED_BASIC_PLAN), /tier/);
  });
});

describe("rabbitmq evidence", () => {
  const listing = [
    "Timeout: 60.0 seconds ...",
    "Listing queues for vhost /symbiolink ...",
    "name\tmessages\tconsumers",
    "plan.user-registered.queue\t0\t1",
    "profile.user-registered.queue\t0\t1",
    "symbiolink.dead-letter.queue\t0\t0",
  ].join("\n");

  it("parses the queue listing ignoring banners and the header", () => {
    const queues = parseQueueList(listing);
    assert.deepEqual(queues.get("plan.user-registered.queue"), { messages: 0, consumers: 1 });
    assert.equal(queues.size, 3);
  });

  it("accepts drained queues with consumers and an empty dead-letter queue", () => {
    assert.doesNotThrow(() => assertQueuesDrained(parseQueueList(listing)));
  });

  it("rejects backlog, missing consumers and dead letters", () => {
    assert.throws(() => assertQueuesDrained(parseQueueList(listing.replace("profile.user-registered.queue\t0\t1", "profile.user-registered.queue\t2\t1"))), /sin consumir/);
    assert.throws(() => assertQueuesDrained(parseQueueList(listing.replace("plan.user-registered.queue\t0\t1", "plan.user-registered.queue\t0\t0"))), /consumidores/);
    assert.throws(() => assertQueuesDrained(parseQueueList(listing.replace("dead-letter.queue\t0\t0", "dead-letter.queue\t1\t0"))), /dead-letter/);
  });
});

describe("report", () => {
  const results = [
    { index: 1, name: "POST /auth/register", outcome: OUTCOME.PASS, detail: "201" },
    { index: 2, name: "POST /auth/login", outcome: OUTCOME.FAIL, detail: "401" },
    { index: 3, name: "redis", outcome: OUTCOME.SKIP, detail: "--skip-docker-evidence" },
  ];

  it("formats a step line with a zero padded index", () => {
    assert.equal(formatStepLine(results[0]), "[PASS] 01 POST /auth/register -> 201");
    assert.equal(formatStepLine({ index: 10, name: "x", outcome: OUTCOME.PASS }), "[PASS] 10 x");
  });

  it("summarizes failures and skips and maps them to the exit code", () => {
    assert.match(summarize(results).line, /3 paso\(s\), 1 con fallo, 1 omitido\(s\)/);
    assert.equal(exitCodeFor(results), EXIT_FAIL);
    assert.equal(exitCodeFor(results.filter((result) => result.outcome !== OUTCOME.FAIL)), EXIT_OK);
  });
});
