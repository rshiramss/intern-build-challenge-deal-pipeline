import { describe, expect, test } from "vitest";
import { countsAsActivity } from "@/domain/deal";
import { getMaxAllowableOffer, getSpread } from "@/domain/money";
import {
  getConversionFunnel,
  getLostReasonCounts,
  getPipelineTotals,
  getStageSummaries,
  matchesFilter,
  sortByUrgency,
  withHealth,
  type StageChange,
} from "@/domain/pipeline";
import type { Stage } from "@/domain/stages";
import { daysAgo, makeDeal, NOW } from "./fixtures";

const deals = withHealth(
  [
    makeDeal({ id: "lead", stage: "LEAD", listPrice: 100_000 }),
    makeDeal({
      id: "late",
      stage: "OFFER_SENT",
      listPrice: 300_000,
      offerPrice: 200_000,
      expectedExitPrice: 220_000,
      nextStepDueAt: "2026-03-01",
    }),
    makeDeal({ id: "unset", stage: "OFFER_SENT", offerPrice: 50_000, nextStepText: null }),
    makeDeal({ id: "won", stage: "CLOSED", offerPrice: 90_000, expectedExitPrice: 105_000 }),
    makeDeal({ id: "lost", stage: "DEAD", offerPrice: 999_000, lostReason: "SELLER_GHOSTED" }),
  ],
  NOW,
);

function moveThrough(dealId: string, ...steps: [Stage, number][]): StageChange[] {
  return steps.map(([toStage, days]) => ({ dealId, toStage, createdAt: daysAgo(days) }));
}

describe("getPipelineTotals", () => {
  test("counts value and spread for active deals only", () => {
    expect(getPipelineTotals(deals)).toEqual({
      activeCount: 3,
      activeValue: 350_000,
      projectedSpread: 20_000,
      attentionCount: 2,
      overdueCount: 1,
      closedCount: 1,
      closedSpread: 15_000,
      deadCount: 1,
    });
  });
});

describe("getStageSummaries", () => {
  test("reports count, value and stuck deals per active stage", () => {
    const summaries = getStageSummaries(deals, [], NOW);
    expect(summaries.map(({ stage }) => stage)).not.toContain("DEAD");
    expect(summaries.find(({ stage }) => stage === "OFFER_SENT")).toEqual({
      stage: "OFFER_SENT",
      count: 2,
      value: 250_000,
      stuckCount: 2,
      averageDays: null,
    });
  });

  test("averages finished and ongoing visits to a stage", () => {
    const changes = [
      ...moveThrough("a", ["LEAD", 10], ["EVALUATING", 6]),
      ...moveThrough("b", ["LEAD", 2]),
    ];
    const [lead, evaluating] = getStageSummaries([], changes, NOW);
    expect(lead.averageDays).toBe(3);
    expect(evaluating.averageDays).toBe(6);
  });
});

describe("getConversionFunnel", () => {
  test("counts skipped stages as passed and dead deals up to where they got", () => {
    const changes = [
      ...moveThrough("skipped", ["LEAD", 9], ["EVALUATING", 8], ["UNDER_CONTRACT", 7]),
      ...moveThrough("died", ["LEAD", 9], ["EVALUATING", 8], ["DEAD", 7]),
    ];
    const reached = getConversionFunnel(changes).map(({ reachedCount }) => reachedCount);
    expect(reached).toEqual([2, 2, 1, 1, 1, 0]);
  });

  test("moving backward does not lower what a deal reached", () => {
    const changes = moveThrough("a", ["LEAD", 9], ["OFFER_SENT", 5], ["EVALUATING", 1]);
    expect(getConversionFunnel(changes)[2]).toEqual({
      stage: "OFFER_SENT",
      reachedCount: 1,
      conversionRate: 1,
    });
  });

  test("has no conversion rate when nothing reached the previous stage", () => {
    expect(getConversionFunnel([]).every(({ conversionRate }) => conversionRate === null)).toBe(
      true,
    );
  });
});

test("morning brief filters exclude finished deals", () => {
  const idsFor = (filter: Parameters<typeof matchesFilter>[1]) =>
    deals.filter((deal) => matchesFilter(deal, filter)).map(({ id }) => id);
  expect(idsFor("all")).toEqual(["lead", "late", "unset"]);
  expect(idsFor("overdue")).toEqual(["late"]);
  expect(idsFor("stale")).toEqual(["unset"]);
  expect(idsFor("soon")).toEqual([]);
});

test("sorts the most urgent deal first", () => {
  expect(sortByUrgency(deals)[0].id).toBe("late");
});

test("counts lost reasons for dead deals", () => {
  expect(getLostReasonCounts(deals)).toEqual([{ reason: "SELLER_GHOSTED", count: 1 }]);
});

test("computes the maximum allowable offer as 70% of ARV less repairs and fee", () => {
  expect(getMaxAllowableOffer({ arvEstimate: 300_000, repairEstimate: 40_000 })).toBe(160_000);
});

test("has no spread until both prices are known", () => {
  expect(getSpread({ offerPrice: 100_000, expectedExitPrice: null })).toBeNull();
});

test("rescheduling and manager notes do not reset the staleness clock", () => {
  expect(countsAsActivity("NOTE", "agent")).toBe(true);
  expect(countsAsActivity("NEXT_STEP", "agent")).toBe(false);
  expect(countsAsActivity("NOTE", "manager")).toBe(false);
  expect(countsAsActivity("CALL", "manager")).toBe(true);
});
