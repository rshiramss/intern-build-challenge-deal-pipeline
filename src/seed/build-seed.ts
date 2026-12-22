import properties from "../../data/properties.json";
import type { NewDeal, NewDealEvent } from "@/db/schema";
import { addDays, toBusinessDate } from "@/domain/dates";
import { SCENARIOS, type Scenario } from "./scenarios";

export const AGENTS = [
  { id: "daniel", name: "Daniel", role: "agent" as const },
  { id: "marco", name: "Marco", role: "agent" as const },
  { id: "priya", name: "Priya", role: "manager" as const },
];

const AGENT_NAMES = { daniel: "Daniel", marco: "Marco" };
const MS_PER_DAY = 86_400_000;
const MS_PER_MINUTE = 60_000;

/** Builds every deal and its history, dated relative to `now`. */
export function buildSeed(now: Date): { deals: NewDeal[]; events: NewDealEvent[] } {
  return {
    deals: SCENARIOS.map((scenario, index) => buildDeal(scenario, index, now)),
    events: SCENARIOS.flatMap((scenario) => buildEvents(scenario, now)),
  };
}

function buildEvents(scenario: Scenario, now: Date): NewDealEvent[] {
  const { history } = scenario;
  return history.map((entry, index) => ({
    dealId: scenario.propertyId,
    actorName: AGENT_NAMES[scenario.agentId],
    eventType: entry.toStage ? "STAGE_CHANGE" : (entry.type ?? "NOTE"),
    fromStage: entry.toStage ? history.slice(0, index).findLast((e) => e.toStage)?.toStage : null,
    toStage: entry.toStage,
    body: entry.body,
    // Minutes keep same-day entries in order without moving them to another day.
    createdAt: new Date(
      now.getTime() - entry.daysAgo * MS_PER_DAY - (history.length - index) * MS_PER_MINUTE,
    ),
  }));
}

function buildDeal(scenario: Scenario, index: number, now: Date): NewDeal {
  const property = findProperty(scenario.propertyId);
  const today = toBusinessDate(now);
  const events = buildEvents(scenario, now);
  const lastMove = events.findLast((event) => event.toStage)!;
  const { contract, nextStep } = scenario;
  const isDone = (key: "emd" | "inspection" | "title") => contract?.done?.includes(key) ?? false;

  return {
    ...property,
    // 555-01xx numbers are reserved for fiction.
    sellerPhone: `(555) 555-01${String(index).padStart(2, "0")}`,
    sellerName: scenario.seller,
    motivationNote: scenario.motivation,
    agentId: scenario.agentId,
    stage: lastMove.toStage!,
    lostReason: scenario.lostReason,
    offerPrice: scenario.offerPrice,
    expectedExitPrice: scenario.exitPrice,
    effectiveDate: contract && addDays(today, -contract.signedDaysAgo),
    targetCloseDate: contract && addDays(today, contract.closesInDays),
    closedAt: lastMove.toStage === "CLOSED" ? toBusinessDate(lastMove.createdAt) : null,
    emdDone: isDone("emd"),
    inspectionDone: isDone("inspection"),
    titleClear: isDone("title"),
    nextStepText: nextStep?.text,
    nextStepDueAt: nextStep && addDays(today, nextStep.inDays),
    nextStepOwner: nextStep && (nextStep.owner ?? AGENT_NAMES[scenario.agentId]),
    stageEnteredAt: lastMove.createdAt,
    lastActivityAt: events.at(-1)!.createdAt,
    createdAt: events[0].createdAt,
    updatedAt: now,
  };
}

function findProperty(propertyId: string) {
  const property = properties.find(({ id }) => id === propertyId);
  if (!property) {
    throw new Error(`Seed scenario refers to unknown property ${propertyId}`);
  }
  return {
    id: property.id,
    address: property.address,
    city: property.city,
    state: property.state,
    zip: property.zip,
    propertyType: property.property_type,
    beds: property.beds,
    baths: property.baths,
    sqft: property.sqft,
    yearBuilt: property.year_built,
    lotSqft: property.lot_sqft,
    listPrice: property.list_price,
    arvEstimate: property.arv_estimate,
    repairEstimate: property.repair_estimate,
    rentEstimateMonthly: property.rent_estimate_monthly,
    source: property.source,
  };
}
