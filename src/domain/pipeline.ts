import { daysSince } from "./dates";
import type { Deal } from "./deal";
import { compareUrgency, getDealHealth, isOverdueReason, type DealHealth } from "./health";
import { getDealValue, getSpread } from "./money";
import {
  ACTIVE_STAGES,
  FUNNEL_STAGES,
  isActiveStage,
  LOST_REASONS,
  type ActiveStage,
  type LostReason,
  type Stage,
} from "./stages";

export type WithHealth<T> = T & { health: DealHealth };

export interface StageChange {
  dealId: string;
  toStage: Stage;
  createdAt: Date;
}

export function withHealth<T extends Deal>(deals: readonly T[], now: Date): WithHealth<T>[] {
  return deals.map((deal) => ({ ...deal, health: getDealHealth(deal, now) }));
}

export function needsAttention({ health }: { health: DealHealth }): boolean {
  return health.status === "OVERDUE" || health.status === "AT_RISK";
}

export const ATTENTION_FILTERS = ["overdue", "stale", "soon", "all"] as const;
export type AttentionFilter = (typeof ATTENTION_FILTERS)[number];

/** Whether an active deal belongs under a Morning Brief chip. Chips may overlap. */
export function matchesFilter(
  deal: WithHealth<Pick<Deal, "stage">>,
  filter: AttentionFilter,
): boolean {
  if (!isActiveStage(deal.stage)) {
    return false;
  }
  const { reasons } = deal.health;
  switch (filter) {
    case "overdue":
      return reasons.some(isOverdueReason);
    case "stale":
      return reasons.some(({ code }) => code === "STALE" || code === "NO_NEXT_STEP");
    case "soon":
      return reasons.some(({ code }) => code === "DUE_SOON" || code === "CLOSING_SOON");
    case "all":
      return true;
  }
}

export function sortByUrgency<T extends WithHealth<Deal>>(deals: readonly T[]): T[] {
  return deals.toSorted(
    (first, second) =>
      compareUrgency(first.health, second.health) || getDealValue(second) - getDealValue(first),
  );
}

export interface PipelineTotals {
  activeCount: number;
  activeValue: number;
  projectedSpread: number;
  attentionCount: number;
  overdueCount: number;
  closedCount: number;
  closedSpread: number;
  deadCount: number;
}

/** Headline numbers. Value and projected spread cover active deals only. */
export function getPipelineTotals(deals: readonly WithHealth<Deal>[]): PipelineTotals {
  const active = deals.filter((deal) => isActiveStage(deal.stage));
  const closed = deals.filter((deal) => deal.stage === "CLOSED");
  return {
    activeCount: active.length,
    activeValue: sum(active.map(getDealValue)),
    projectedSpread: sum(active.map((deal) => getSpread(deal) ?? 0)),
    attentionCount: active.filter(needsAttention).length,
    overdueCount: active.filter((deal) => deal.health.status === "OVERDUE").length,
    closedCount: closed.length,
    closedSpread: sum(closed.map((deal) => getSpread(deal) ?? 0)),
    deadCount: deals.filter((deal) => deal.stage === "DEAD").length,
  };
}

export interface StageSummary {
  stage: ActiveStage;
  count: number;
  value: number;
  stuckCount: number;
  /** Mean over every visit to the stage, including ones still running. */
  averageDays: number | null;
}

export function getStageSummaries(
  deals: readonly WithHealth<Deal>[],
  stageChanges: readonly StageChange[],
  now: Date,
): StageSummary[] {
  const daysByStage = getDaysInStage(stageChanges, now);
  return ACTIVE_STAGES.map((stage) => {
    const stageDeals = deals.filter((deal) => deal.stage === stage);
    const visits = daysByStage.get(stage) ?? [];
    return {
      stage,
      count: stageDeals.length,
      value: sum(stageDeals.map(getDealValue)),
      stuckCount: stageDeals.filter(needsAttention).length,
      averageDays: visits.length > 0 ? sum(visits) / visits.length : null,
    };
  });
}

export interface FunnelStep {
  stage: Stage;
  reachedCount: number;
  /** Share of deals from the previous step that got here; null for the first. */
  conversionRate: number | null;
}

/**
 * Counts the furthest stage each deal ever reached, so a deal that skipped a
 * stage or later died still counts for everything up to its high-water mark.
 */
export function getConversionFunnel(stageChanges: readonly StageChange[]): FunnelStep[] {
  const furthestSteps = [...groupByDeal(stageChanges).values()].map((changes) =>
    Math.max(...changes.map(({ toStage }) => getFunnelIndex(toStage))),
  );
  const reachedCounts = FUNNEL_STAGES.map(
    (_, stepIndex) => furthestSteps.filter((furthest) => furthest >= stepIndex).length,
  );
  return FUNNEL_STAGES.map((stage, stepIndex) => {
    const previousCount = reachedCounts[stepIndex - 1];
    return {
      stage,
      reachedCount: reachedCounts[stepIndex],
      conversionRate: previousCount ? reachedCounts[stepIndex] / previousCount : null,
    };
  });
}

export interface LostReasonCount {
  reason: LostReason;
  count: number;
}

export function getLostReasonCounts(
  deals: readonly Pick<Deal, "stage" | "lostReason">[],
): LostReasonCount[] {
  return LOST_REASONS.map((reason) => ({
    reason,
    count: deals.filter((deal) => deal.stage === "DEAD" && deal.lostReason === reason).length,
  }))
    .filter(({ count }) => count > 0)
    .toSorted((first, second) => second.count - first.count);
}

function getDaysInStage(stageChanges: readonly StageChange[], now: Date): Map<Stage, number[]> {
  const visits = [...groupByDeal(stageChanges).values()].flatMap((changes) => {
    const ordered = changes.toSorted(
      (first, second) => first.createdAt.getTime() - second.createdAt.getTime(),
    );
    return ordered.map(({ toStage, createdAt }, changeIndex) => ({
      stage: toStage,
      days: daysSince(createdAt, ordered[changeIndex + 1]?.createdAt ?? now),
    }));
  });
  const visitsByStage = Map.groupBy(visits, ({ stage }) => stage);
  return new Map(
    [...visitsByStage].map(([stage, stageVisits]) => [stage, stageVisits.map(({ days }) => days)]),
  );
}

function groupByDeal(stageChanges: readonly StageChange[]): Map<string, StageChange[]> {
  return Map.groupBy(stageChanges, ({ dealId }) => dealId);
}

function getFunnelIndex(stage: Stage): number {
  return (FUNNEL_STAGES as readonly Stage[]).indexOf(stage);
}

function sum(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0);
}
