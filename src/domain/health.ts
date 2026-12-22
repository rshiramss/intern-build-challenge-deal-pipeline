import { daysBetween, daysSince, toBusinessDate, type IsoDate } from "./dates";
import type { Deal } from "./deal";
import { getMilestones, type Milestone } from "./milestones";
import { isActiveStage, MAX_DAYS_STALE, STAGE_LABELS } from "./stages";

export const DUE_SOON_DAYS = 2;
export const CLOSING_SOON_DAYS = 5;

export type HealthStatus = "OVERDUE" | "AT_RISK" | "ON_TRACK" | "HEALTHY";

export type ReasonCode =
  | "MILESTONE_OVERDUE"
  | "NEXT_STEP_OVERDUE"
  | "CLOSING_SOON"
  | "DUE_SOON"
  | "STALE"
  | "NO_NEXT_STEP";

export interface HealthReason {
  code: ReasonCode;
  label: string;
  /** Larger is more pressing among reasons with the same code. */
  pressure: number;
}

export interface DealHealth {
  status: HealthStatus;
  /** Most urgent first. */
  reasons: HealthReason[];
}

/** Most urgent first. A missed contract deadline can forfeit the deal, so it leads. */
const REASON_PRIORITY: readonly ReasonCode[] = [
  "MILESTONE_OVERDUE",
  "NEXT_STEP_OVERDUE",
  "CLOSING_SOON",
  "DUE_SOON",
  "STALE",
  "NO_NEXT_STEP",
];

const STATUS_PRIORITY: readonly HealthStatus[] = ["OVERDUE", "AT_RISK", "ON_TRACK", "HEALTHY"];

type HealthDeal = Omit<Deal, "id" | "agentId">;

/** Whether a deal needs attention right now, and every reason why. */
export function getDealHealth(deal: HealthDeal, now: Date): DealHealth {
  if (!isActiveStage(deal.stage)) {
    return { status: "HEALTHY", reasons: [] };
  }

  const today = toBusinessDate(now);
  const milestones = deal.stage === "UNDER_CONTRACT" ? getMilestones(deal) : [];
  const reasons = [
    ...milestones.map((milestone) => getMilestoneReason(milestone, today)),
    getNextStepReason(deal, today),
    getStaleReason(deal, now),
  ]
    .filter((reason) => reason !== null)
    .sort(compareReasons);

  const isOverdue = reasons.some(isOverdueReason);
  if (isOverdue) {
    return { status: "OVERDUE", reasons };
  }
  return { status: reasons.length > 0 ? "AT_RISK" : "ON_TRACK", reasons };
}

export function isOverdueReason(reason: HealthReason): boolean {
  return reason.code === "MILESTONE_OVERDUE" || reason.code === "NEXT_STEP_OVERDUE";
}

/** Sort comparator: most urgent deal first. */
export function compareUrgency(first: DealHealth, second: DealHealth): number {
  const statusOrder =
    STATUS_PRIORITY.indexOf(first.status) - STATUS_PRIORITY.indexOf(second.status);
  if (statusOrder !== 0 || first.reasons.length === 0 || second.reasons.length === 0) {
    return statusOrder;
  }
  return compareReasons(first.reasons[0], second.reasons[0]);
}

function compareReasons(first: HealthReason, second: HealthReason): number {
  const codeOrder = REASON_PRIORITY.indexOf(first.code) - REASON_PRIORITY.indexOf(second.code);
  return codeOrder || second.pressure - first.pressure;
}

function getMilestoneReason(milestone: Milestone, today: IsoDate): HealthReason | null {
  if (milestone.isDone) {
    return null;
  }
  const daysLeft = daysBetween(today, milestone.dueDate);
  if (daysLeft < 0) {
    return {
      code: "MILESTONE_OVERDUE",
      label: `${milestone.label} ${-daysLeft}d overdue`,
      pressure: -daysLeft,
    };
  }
  if (milestone.key === "closing") {
    return daysLeft <= CLOSING_SOON_DAYS
      ? { code: "CLOSING_SOON", label: `Closing ${formatDaysLeft(daysLeft)}`, pressure: -daysLeft }
      : null;
  }
  if (daysLeft > DUE_SOON_DAYS) {
    return null;
  }
  const verb = milestone.key === "inspection" ? "ends" : "due";
  return {
    code: "DUE_SOON",
    label: `${milestone.label} ${verb} ${formatDaysLeft(daysLeft)}`,
    pressure: -daysLeft,
  };
}

function getNextStepReason(deal: HealthDeal, today: IsoDate): HealthReason | null {
  if (!deal.nextStepText || !deal.nextStepDueAt) {
    return { code: "NO_NEXT_STEP", label: "No next step", pressure: 0 };
  }
  const daysLeft = daysBetween(today, deal.nextStepDueAt);
  if (daysLeft < 0) {
    return {
      code: "NEXT_STEP_OVERDUE",
      label: `${deal.nextStepText} ${-daysLeft}d overdue`,
      pressure: -daysLeft,
    };
  }
  if (daysLeft > DUE_SOON_DAYS) {
    return null;
  }
  return {
    code: "DUE_SOON",
    label: `${deal.nextStepText} due ${formatDaysLeft(daysLeft)}`,
    pressure: -daysLeft,
  };
}

function getStaleReason(deal: HealthDeal, now: Date): HealthReason | null {
  if (!isActiveStage(deal.stage)) {
    return null;
  }
  const quietDays = daysSince(deal.lastActivityAt, now);
  if (quietDays < MAX_DAYS_STALE[deal.stage]) {
    return null;
  }
  return {
    code: "STALE",
    label: `Stale ${quietDays}d · ${STAGE_LABELS[deal.stage]}`,
    pressure: quietDays - MAX_DAYS_STALE[deal.stage],
  };
}

function formatDaysLeft(daysLeft: number): string {
  return daysLeft === 0 ? "today" : `in ${daysLeft}d`;
}
