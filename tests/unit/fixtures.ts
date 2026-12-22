import type { Deal } from "@/domain/deal";

/** Tuesday 10 March 2026, 9am in Texas. */
export const NOW = new Date("2026-03-10T14:00:00Z");
export const TODAY = "2026-03-10";

export function daysAgo(days: number): Date {
  return new Date(NOW.getTime() - days * 86_400_000);
}

/** A healthy EVALUATING deal: active today, next step a week out. */
export function makeDeal(overrides: Partial<Deal> = {}): Deal {
  return {
    id: "P001",
    agentId: "daniel",
    stage: "EVALUATING",
    lostReason: null,
    motivationNote: "Relocating",
    listPrice: 200_000,
    arvEstimate: 300_000,
    repairEstimate: 40_000,
    offerPrice: null,
    expectedExitPrice: null,
    effectiveDate: null,
    targetCloseDate: null,
    emdDueOverride: null,
    inspectionDueOverride: null,
    titleDueOverride: null,
    emdDone: false,
    inspectionDone: false,
    titleClear: false,
    nextStepText: "Call Seller",
    nextStepDueAt: "2026-03-17",
    stageEnteredAt: NOW,
    lastActivityAt: NOW,
    ...overrides,
  };
}

/** Signed today, closing in 30 days, so no deadline is near. */
export function makeContractDeal(overrides: Partial<Deal> = {}): Deal {
  return makeDeal({
    stage: "UNDER_CONTRACT",
    offerPrice: 160_000,
    effectiveDate: TODAY,
    targetCloseDate: "2026-04-09",
    ...overrides,
  });
}
