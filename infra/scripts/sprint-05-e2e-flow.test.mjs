import assert from "node:assert/strict";
import { describe, it } from "node:test";
import * as flow from "./sprint-05-e2e-flow.mjs";

const NOW = new Date("2026-11-17T15:30:00Z");

describe("sprint-05-e2e-flow", () => {
  it("buildUtcDateRange builds contiguous 7-day and 91-day UTC spans", () => {
    assert.deepEqual(flow.buildUtcDateRange(7, NOW), { from: "2026-11-11", to: "2026-11-17" });
    assert.deepEqual(flow.buildUtcDateRange(91, NOW), { from: "2026-08-19", to: "2026-11-17" });
    assert.throws(() => flow.buildUtcDateRange(0, NOW));
  });

  it("assertPublicTemplateCatalog requires all four active foundational templates", () => {
    const valid = flow.EXPECTED_TEMPLATE_CODES.map((id) => ({ id, active: true, tokens: { global: {} } }));
    assert.doesNotThrow(() => flow.assertPublicTemplateCatalog(valid));
    assert.throws(() => flow.assertPublicTemplateCatalog(valid.slice(0, 3)));
  });

  it("assertAnalyticsDashboard verifies contiguous dailySeries and descending topLinks", () => {
    const profileId = "11111111-1111-4111-8111-111111111111";
    const link1 = "22222222-2222-4222-8222-222222222222";
    const link2 = "33333333-3333-4333-8333-333333333333";
    const series = [
      { date: "2026-11-15", visits: 0, clicks: 0 },
      { date: "2026-11-16", visits: 1, clicks: 1 },
      { date: "2026-11-17", visits: 2, clicks: 3 },
    ];
    assert.doesNotThrow(() =>
      flow.assertAnalyticsDashboard(
        {
          profileId,
          todayVisits: 2,
          totalVisits: 3,
          todayClicks: 3,
          totalClicks: 4,
          period: { from: "2026-11-15", to: "2026-11-17", totalVisits: 3, totalClicks: 4 },
          dailySeries: series,
          topLinks: [
            { linkId: link1, clicks: 3 },
            { linkId: link2, clicks: 1 },
          ],
        },
        { profileId, from: "2026-11-15", to: "2026-11-17", expectedDays: 3, minVisits: 2, minClicks: 3, topLinkId: link1 },
      ),
    );
  });

  it("assertSprint05QueuesDrained validates consumers, empty queues, and empty DLQ", () => {
    const ok = new Map([
      ...flow.SPRINT_05_FUNCTIONAL_QUEUES.map((q) => [q, { messagesReady: 0, messagesUnacknowledged: 0, messages: 0, consumers: 1 }]),
      [flow.DEAD_LETTER_QUEUE, { messagesReady: 0, messagesUnacknowledged: 0, messages: 0, consumers: 0 }],
    ]);
    assert.equal(flow.PROBLEM_ANALYTICS_PERIOD_RESTRICTED, "ERR_ANALYTICS_PERIOD_RESTRICTED_403");
    assert.ok(flow.SPRINT_05_FUNCTIONAL_QUEUES.includes("analytics.visits.queue"));
    assert.ok(flow.SPRINT_05_FUNCTIONAL_QUEUES.includes("analytics.plan-entitlements.queue"));
    assert.doesNotThrow(() => flow.assertSprint05QueuesDrained(ok));
    ok.set("analytics.clicks.queue", { messagesReady: 1, messagesUnacknowledged: 0, messages: 1, consumers: 1 });
    assert.throws(() => flow.assertSprint05QueuesDrained(ok));
  });

  it("exitCodeFor distinguishes PASS, FAIL and SKIP", () => {
    assert.equal(flow.exitCodeFor([{ outcome: flow.OUTCOME.PASS }]), flow.EXIT_OK);
    assert.equal(flow.exitCodeFor([{ outcome: flow.OUTCOME.PASS }, { outcome: flow.OUTCOME.SKIP }]), flow.EXIT_PRECONDITION);
    assert.equal(flow.exitCodeFor([{ outcome: flow.OUTCOME.FAIL }, { outcome: flow.OUTCOME.SKIP }]), flow.EXIT_FAIL);
  });
});
