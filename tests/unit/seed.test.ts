import { expect, test } from "vitest";
import type { Deal } from "@/domain/deal";
import { getDealHealth } from "@/domain/health";
import { getAllowedTransitions } from "@/domain/transitions";
import { buildSeed } from "@/seed/build-seed";
import { SCENARIO_BUCKETS, type Scenario } from "@/seed/scenarios";
import { makeDeal, NOW } from "./fixtures";

const seed = buildSeed(NOW);
const seededDeals = seed.deals.map((deal) => {
  const definedFields = Object.entries(deal).filter(([, value]) => value !== undefined);
  const blank = makeDeal({ nextStepText: null, nextStepDueAt: null });
  return { ...blank, ...Object.fromEntries(definedFields) } as Deal;
});

function getStatuses(bucket: Scenario[]) {
  const ids = new Set(bucket.map(({ propertyId }) => propertyId));
  return seededDeals.filter(({ id }) => ids.has(id)).map((deal) => getDealHealth(deal, NOW).status);
}

test("turns all 30 properties into deals, 22 for Daniel and 8 for Marco", () => {
  expect(new Set(seededDeals.map(({ id }) => id)).size).toBe(30);
  expect(seededDeals.filter(({ agentId }) => agentId === "daniel")).toHaveLength(22);
  expect(seededDeals.filter(({ agentId }) => agentId === "marco")).toHaveLength(8);
});

test("each bucket shows the health it was written to show", () => {
  expect(getStatuses(SCENARIO_BUCKETS.OVERDUE)).toEqual(Array(5).fill("OVERDUE"));
  expect(getStatuses(SCENARIO_BUCKETS.STALE_OR_NO_NEXT_STEP)).toEqual(Array(5).fill("AT_RISK"));
  // Two of the 13 healthy deals are flagged only because they are about to close.
  expect(getStatuses(SCENARIO_BUCKETS.HEALTHY).toSorted()).toEqual([
    ...Array(2).fill("AT_RISK"),
    ...Array(11).fill("ON_TRACK"),
  ]);
  expect(getStatuses(SCENARIO_BUCKETS.CLOSED)).toEqual(Array(3).fill("HEALTHY"));
  expect(getStatuses(SCENARIO_BUCKETS.DEAD)).toEqual(Array(4).fill("HEALTHY"));
});

test("every seeded stage change follows the transition rules", () => {
  const moves = seed.events.filter(({ fromStage, toStage }) => fromStage && toStage);
  for (const { dealId, fromStage, toStage } of moves) {
    expect(getAllowedTransitions(fromStage!), `${dealId} from ${fromStage}`).toContain(toStage);
  }
});
