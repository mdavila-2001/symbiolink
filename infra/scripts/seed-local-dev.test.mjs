import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  assertValidUuid,
  buildAdminCredentials,
  buildProCheckoutPayload,
  formatSummaryLines,
  parseSeedArgs,
} from "./seed-local-dev.mjs";

describe("parseSeedArgs", () => {
  it("defaults to http://localhost:3000 and accepts --api override", () => {
    assert.deepEqual(parseSeedArgs([]), { api: "http://localhost:3000" });
    assert.deepEqual(parseSeedArgs(["--api", "http://127.0.0.1:3000"]), { api: "http://127.0.0.1:3000" });
  });

  it("rejects unknown arguments", () => {
    assert.throws(() => parseSeedArgs(["--unknown"]), /Argumento invalido/);
  });

  it("refuses any non-local gateway so known demo passwords never reach a shared environment", () => {
    assert.throws(() => parseSeedArgs(["--api", "https://api.symbio.link"]), /solo se ejecuta contra localhost/);
    assert.throws(() => parseSeedArgs(["--api", "http://localhost.evil.example:3000"]), /solo se ejecuta contra localhost/);
    assert.throws(() => parseSeedArgs(["--api", "no-es-una-url"]), /no es una URL valida/);
    assert.deepEqual(parseSeedArgs(["--api", "http://[::1]:3000"]), { api: "http://[::1]:3000" });
  });
});

describe("buildAdminCredentials", () => {
  it("prefers process.env over e2e.env and falls back safely", () => {
    const fromProcess = buildAdminCredentials({ E2E_ADMIN_EMAIL: "a@x.local", E2E_ADMIN_PASSWORD: "p1" }, { E2E_ADMIN_EMAIL: "b@x.local" });
    assert.deepEqual(fromProcess, { email: "a@x.local", password: "p1" });
    const fromFile = buildAdminCredentials({}, { E2E_ADMIN_EMAIL: "file@x.local", E2E_ADMIN_PASSWORD: "p2" });
    assert.deepEqual(fromFile, { email: "file@x.local", password: "p2" });
  });

  it("fails instead of falling back to a hardcoded admin password", () => {
    assert.throws(() => buildAdminCredentials({}, {}), /E2E_ADMIN_PASSWORD/);
    assert.throws(() => buildAdminCredentials({ E2E_ADMIN_PASSWORD: "" }, {}), /E2E_ADMIN_PASSWORD/);
  });
});

describe("assertValidUuid", () => {
  it("accepts UUID v4 and rejects SQL injection attempts", () => {
    const valid = "11111111-2222-4333-8444-555555555555";
    assert.equal(assertValidUuid(valid, "sub"), valid);
    assert.throws(() => assertValidUuid("'; DROP TABLE accounts; --", "sub"), /UUID valido/);
  });
});

describe("formatSummaryLines", () => {
  it("formats ready-to-use local credentials without tokens", () => {
    const lines = formatSummaryLines(
      { email: "admin@symbiolink.local", password: "secret" },
      { username: "demo-basico", email: "basico@symbiolink.local" },
      { username: "demo-pro", email: "pro@symbiolink.local" },
    );
    const output = lines.join("\n");
    assert.equal(output.includes("ROLE_ADMIN"), true);
    assert.equal(output.includes("@demo-pro"), true);
    assert.equal(output.includes("Bearer"), false);
  });
});

describe("buildProCheckoutPayload", () => {
  it("builds PRO checkout payload with MONTHLY billingPeriod", () => {
    const key = "11111111-2222-4333-8444-555555555555";
    assert.deepEqual(buildProCheckoutPayload(key), {
      planCode: "PRO",
      billingPeriod: "MONTHLY",
      idempotencyKey: key,
    });
  });
});
