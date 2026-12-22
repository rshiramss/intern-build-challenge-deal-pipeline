import { describe, expect, test } from "vitest";
import type { Deal } from "@/domain/deal";
import { compareUrgency, getDealHealth } from "@/domain/health";
import { MAX_DAYS_STALE, type ActiveStage } from "@/domain/stages";
import { daysAgo, makeContractDeal, makeDeal, NOW } from "./fixtures";

function evaluate(deal: Deal) {
  const { status, reasons } = getDealHealth(deal, NOW);
  return { status, labels: reasons.map(({ label }) => label) };
}

describe("getDealHealth", () => {
  test("an active deal with a future next step and recent activity is on track", () => {
    expect(evaluate(makeDeal())).toEqual({ status: "ON_TRACK", labels: [] });
  });

  test.each(["CLOSED", "DEAD"] as const)("%s deals never need attention", (stage) => {
    const neglected = makeContractDeal({
      stage,
      nextStepText: null,
      lastActivityAt: daysAgo(90),
      effectiveDate: "2026-01-01",
      targetCloseDate: "2026-01-20",
    });
    expect(evaluate(neglected)).toEqual({ status: "HEALTHY", labels: [] });
  });

  test.each<[string, string, string[]]>([
    ["2026-03-09", "OVERDUE", ["Call Seller 1d overdue"]],
    ["2026-03-10", "AT_RISK", ["Call Seller due today"]],
    ["2026-03-12", "AT_RISK", ["Call Seller due in 2d"]],
    ["2026-03-13", "ON_TRACK", []],
  ])("next step due %s is %s", (nextStepDueAt, status, labels) => {
    expect(evaluate(makeDeal({ nextStepDueAt }))).toEqual({ status, labels });
  });

  test("a follow-up due today is not overdue on a Texas evening, when UTC is already tomorrow", () => {
    const tonight = new Date("2026-03-11T03:00:00Z");
    const deal = makeDeal({ nextStepDueAt: "2026-03-10", lastActivityAt: tonight });
    expect(getDealHealth(deal, tonight).status).toBe("AT_RISK");
  });

  test("an active deal without a next step is at risk", () => {
    const deal = makeDeal({ nextStepText: null, nextStepDueAt: null });
    expect(evaluate(deal)).toEqual({ status: "AT_RISK", labels: ["No next step"] });
  });

  test.each(Object.entries(MAX_DAYS_STALE) as [ActiveStage, number][])(
    "%s goes stale at %i quiet days and not a day before",
    (stage, threshold) => {
      const quietFor = (days: number) =>
        getDealHealth(makeDeal({ stage, lastActivityAt: daysAgo(days) }), NOW).reasons;
      expect(quietFor(threshold - 1)).toEqual([]);
      expect(quietFor(threshold)).toMatchObject([{ code: "STALE" }]);
    },
  );

  test.each<[string, string, string]>([
    ["2026-03-09", "OVERDUE", "Closing 1d overdue"],
    ["2026-03-10", "AT_RISK", "Closing today"],
    ["2026-03-15", "AT_RISK", "Closing in 5d"],
  ])("a contract closing %s is %s", (targetCloseDate, status, label) => {
    const deal = makeContractDeal({
      targetCloseDate,
      effectiveDate: "2026-02-20",
      emdDone: true,
      inspectionDone: true,
      titleClear: true,
    });
    expect(evaluate(deal)).toEqual({ status, labels: [label] });
  });

  test("a contract closing in 6 days is not flagged yet", () => {
    const deal = makeContractDeal({ targetCloseDate: "2026-03-16", titleClear: true });
    expect(evaluate(deal).status).toBe("ON_TRACK");
  });

  test("a missed milestone is overdue until it is checked off", () => {
    const missed = makeContractDeal({ effectiveDate: "2026-03-05" });
    expect(evaluate(missed)).toEqual({
      status: "OVERDUE",
      labels: ["EMD 2d overdue", "Inspection ends in 2d"],
    });
    expect(evaluate({ ...missed, emdDone: true }).status).toBe("AT_RISK");
  });

  test("ignores leftover contract dates outside Under Contract", () => {
    const deal = makeContractDeal({ stage: "NEGOTIATING", effectiveDate: "2026-01-01" });
    expect(evaluate(deal).status).toBe("ON_TRACK");
  });

  test("lists every reason, most urgent first", () => {
    const deal = makeDeal({ nextStepDueAt: "2026-03-07", lastActivityAt: daysAgo(5) });
    expect(evaluate(deal).labels).toEqual(["Call Seller 3d overdue", "Stale 5d · Evaluating"]);
  });
});

describe("compareUrgency", () => {
  test("ranks missed contract deadlines, then late follow-ups, then at-risk deals", () => {
    const healthByName = {
      onTrack: getDealHealth(makeDeal(), NOW),
      noNextStep: getDealHealth(makeDeal({ nextStepText: null }), NOW),
      oneDayLate: getDealHealth(makeDeal({ nextStepDueAt: "2026-03-09" }), NOW),
      threeDaysLate: getDealHealth(makeDeal({ nextStepDueAt: "2026-03-07" }), NOW),
      missedEmd: getDealHealth(makeContractDeal({ effectiveDate: "2026-03-06" }), NOW),
    };
    const ranked = Object.entries(healthByName)
      .toSorted(([, first], [, second]) => compareUrgency(first, second))
      .map(([name]) => name);
    expect(ranked).toEqual(["missedEmd", "threeDaysLate", "oneDayLate", "noNextStep", "onTrack"]);
  });
});
