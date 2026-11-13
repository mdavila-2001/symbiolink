import assert from "node:assert/strict";
import { test } from "node:test";
import { eligibleProfiles, planBackfill } from "./analytics-mappings-backfill.mjs";

const profile = (id, status, username) => ({ id, account_id: `acc-${id}`, status, username });

test("solo los perfiles ACTIVE con username son elegibles", () => {
  const all = [profile("1", "ACTIVE", "a"), profile("2", "PENDING", null), profile("3", "SUSPENDED", "c"), profile("4", "ACTIVE", null)];
  assert.deepEqual(eligibleProfiles(all).map((p) => p.id), ["1"]);
});

test("el plan omite los perfiles que ya tienen mapeo", () => {
  const all = [profile("1", "ACTIVE", "a"), profile("2", "ACTIVE", "b")];
  assert.deepEqual(planBackfill(all, ["1"]).map((p) => p.id), ["2"]);
});

test("el plan es idempotente: sin pendientes no devuelve filas", () => {
  const all = [profile("1", "ACTIVE", "a")];
  assert.deepEqual(planBackfill(all, ["1"]), []);
});
