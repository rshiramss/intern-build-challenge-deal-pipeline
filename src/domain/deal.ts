import type { IsoDate } from "./dates";
import type { LostReason, Stage } from "./stages";

/** The deal fields the pipeline rules read. Database rows satisfy this shape. */
export interface Deal {
  id: string;
  agentId: string;
  stage: Stage;
  lostReason: LostReason | null;
  motivationNote: string | null;
  listPrice: number;
  arvEstimate: number;
  repairEstimate: number;
  offerPrice: number | null;
  expectedExitPrice: number | null;
  effectiveDate: IsoDate | null;
  targetCloseDate: IsoDate | null;
  emdDueOverride: IsoDate | null;
  inspectionDueOverride: IsoDate | null;
  titleDueOverride: IsoDate | null;
  emdDone: boolean;
  inspectionDone: boolean;
  titleClear: boolean;
  nextStepText: string | null;
  nextStepDueAt: IsoDate | null;
  stageEnteredAt: Date;
  lastActivityAt: Date;
}

export const EVENT_TYPES = [
  "STAGE_CHANGE",
  "NOTE",
  "CALL",
  "TEXT",
  "EMAIL",
  "NEXT_STEP",
  "OFFER",
  "MILESTONE",
] as const;
export type EventType = (typeof EVENT_TYPES)[number];

export const LOGGABLE_EVENT_TYPES = [
  "CALL",
  "TEXT",
  "EMAIL",
  "NOTE",
] as const satisfies readonly EventType[];

export const NEXT_STEP_ACTIONS = [
  "Call Seller",
  "Send Offer",
  "Follow Up",
  "Walkthrough",
  "Send Contract",
  "Chase Title",
  "Buyer Pitch",
] as const;

/** Next-step owners besides the deal's own agent. */
export const PARTNER_OWNERS = ["TC", "Title", "Buyer"] as const;

export type AgentRole = "agent" | "manager";

/**
 * Whether an event resets the staleness clock. Two things deliberately do not:
 * rescheduling a next step (snoozing is not progress), and a manager's own note
 * (Priya asking "any news?" must not hide a quiet deal from her stuck list).
 */
export function countsAsActivity(eventType: EventType, actorRole: AgentRole): boolean {
  if (eventType === "NEXT_STEP") {
    return false;
  }
  return !(eventType === "NOTE" && actorRole === "manager");
}
