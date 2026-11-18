import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildConditions, GATE_NAME, MAX_DUPLICATION_PERCENT, MIN_COVERAGE_PERCENT, readSettings } from "./sonar-quality-gate.mjs";

describe("buildConditions", () => {
  it("makes coverage part of the gate together with the rule 06 pillars", () => {
    const byMetric = Object.fromEntries(buildConditions().map((c) => [c.metric, c]));

    assert.deepEqual(byMetric.coverage, { metric: "coverage", op: "LT", error: MIN_COVERAGE_PERCENT });
    assert.equal(MIN_COVERAGE_PERCENT, 80);
    assert.deepEqual(byMetric.duplicated_lines_density, { metric: "duplicated_lines_density", op: "GT", error: MAX_DUPLICATION_PERCENT });
    for (const rating of ["reliability_rating", "security_rating", "sqale_rating"]) {
      assert.deepEqual(byMetric[rating], { metric: rating, op: "GT", error: 1 });
    }
    assert.deepEqual(byMetric.security_hotspots_reviewed, { metric: "security_hotspots_reviewed", op: "LT", error: 100 });
  });

  it("uses a stable gate name and one condition per metric", () => {
    assert.equal(GATE_NAME, "SymbioLink");
    const metrics = buildConditions().map((c) => c.metric);
    assert.equal(new Set(metrics).size, metrics.length);
  });
});

describe("readSettings", () => {
  it("requires the host and a token from the environment and never from the repo", () => {
    assert.throws(() => readSettings({}), /SONAR_HOST_URL y SONAR_TOKEN/);
    assert.throws(() => readSettings({ SONAR_HOST_URL: "http://localhost:9000" }), /SONAR_TOKEN/);
  });

  it("trims trailing slashes and sends the token as the basic-auth user", () => {
    const settings = readSettings({ SONAR_HOST_URL: "http://localhost:9000//", SONAR_TOKEN: "abc" });

    assert.equal(settings.host, "http://localhost:9000");
    assert.equal(settings.authorization, `Basic ${Buffer.from("abc:").toString("base64")}`);
  });
});
