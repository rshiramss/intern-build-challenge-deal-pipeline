import { eq } from "drizzle-orm";
import type { Database } from "@/db/client";
import {
  agents,
  dealEvents,
  deals,
  type AgentRow,
  type DealRow,
  type NewDealEvent,
} from "@/db/schema";
import { toBusinessDate, type IsoDate } from "@/domain/dates";
import { countsAsActivity, type EventType } from "@/domain/deal";
import { formatDate, formatMoney } from "@/domain/format";
import { getDeadlinePatch, getMilestones, type DeadlineKey } from "@/domain/milestones";
import { isActiveStage, LOST_REASON_LABELS, STAGE_LABELS, type Stage } from "@/domain/stages";
import { validateTransition, type TransitionInput } from "@/domain/transitions";

/** A request the pipeline rules refuse. The message is safe to show the user. */
export class DealRuleError extends Error {}

/** Who is changing which deal, and when. */
export interface ChangeContext {
  dealId: string;
  viewerId: string;
  now: Date;
  /**
   * `updatedAt` of the deal the user was looking at. When given, the change is
   * refused if the deal has moved on, so a stale form can't undo newer values.
   */
  expectedVersion?: string;
}

interface DealChange {
  patch: Partial<DealRow>;
  event: Pick<NewDealEvent, "eventType" | "body" | "fromStage" | "toStage">;
}

export async function moveStage(
  db: Database,
  context: ChangeContext,
  toStage: Stage,
  input: TransitionInput,
): Promise<void> {
  await changeDeal(db, context, (deal) => {
    const result = validateTransition(deal, toStage, input);
    if (!result.isAllowed) {
      throw new DealRuleError(result.message);
    }
    requireNotFuture("closed date", input.closedAt, context.now);
    requireNotFuture("effective date", input.effectiveDate, context.now);
    return {
      patch: {
        ...getStagePatch(deal, toStage, input),
        stage: toStage,
        stageEnteredAt: context.now,
      },
      event: {
        eventType: "STAGE_CHANGE",
        fromStage: deal.stage,
        toStage,
        body: describeMove(toStage, input),
      },
    };
  });
}

export async function logActivity(
  db: Database,
  context: ChangeContext,
  eventType: EventType,
  body: string,
): Promise<void> {
  await changeDeal(db, context, () => ({ patch: {}, event: { eventType, body } }));
}

export interface NextStep {
  text: string;
  dueAt: IsoDate;
  owner: string;
}

export async function setNextStep(
  db: Database,
  context: ChangeContext,
  { text, dueAt, owner }: NextStep,
): Promise<void> {
  await changeDeal(db, context, (deal) => {
    requireActive(deal);
    if (dueAt < toBusinessDate(context.now)) {
      throw new DealRuleError("Pick today or a later date for the next step.");
    }
    return {
      patch: { nextStepText: text, nextStepDueAt: dueAt, nextStepOwner: owner },
      event: {
        eventType: "NEXT_STEP",
        body: `Next step: ${text}, due ${formatDate(dueAt)} (${owner})`,
      },
    };
  });
}

export interface DealNumbers {
  offerPrice: number | null;
  expectedExitPrice: number | null;
  arvEstimate: number;
  repairEstimate: number;
}

const NUMBER_LABELS: Record<keyof DealNumbers, string> = {
  offerPrice: "Offer",
  expectedExitPrice: "Expected exit",
  arvEstimate: "ARV estimate",
  repairEstimate: "Repair estimate",
};

export async function updateNumbers(
  db: Database,
  context: ChangeContext,
  numbers: DealNumbers,
): Promise<void> {
  await changeDeal(db, context, (deal) => {
    requireActive(deal);
    const hasOfferStage = deal.stage !== "LEAD" && deal.stage !== "EVALUATING";
    if (hasOfferStage && !numbers.offerPrice) {
      throw new DealRuleError(`A deal in ${STAGE_LABELS[deal.stage]} needs an offer price.`);
    }
    const keys = Object.keys(NUMBER_LABELS) as (keyof DealNumbers)[];
    const changes = keys
      .filter((key) => numbers[key] !== deal[key])
      .map(
        (key) =>
          `${NUMBER_LABELS[key]} ${describeAmount(deal[key])} → ${describeAmount(numbers[key])}`,
      );
    if (changes.length === 0) {
      throw new DealRuleError("Nothing changed.");
    }
    return { patch: { ...numbers }, event: { eventType: "OFFER", body: changes.join("; ") } };
  });
}

const DONE_FIELDS = {
  emd: "emdDone",
  inspection: "inspectionDone",
  title: "titleClear",
} as const;
export type CheckableMilestone = keyof typeof DONE_FIELDS;

export async function setMilestoneDone(
  db: Database,
  context: ChangeContext,
  key: CheckableMilestone,
  isDone: boolean,
): Promise<void> {
  await changeDeal(db, context, (deal) => {
    const milestone = requireMilestones(deal).find((candidate) => candidate.key === key)!;
    return {
      patch: { [DONE_FIELDS[key]]: isDone },
      event: {
        eventType: "MILESTONE",
        body: `${milestone.label} ${isDone ? "done" : "reopened"}`,
      },
    };
  });
}

export async function changeDeadline(
  db: Database,
  context: ChangeContext,
  key: DeadlineKey,
  date: IsoDate,
  reason: string,
): Promise<void> {
  await changeDeal(db, context, (deal) => {
    if (key === "effective") {
      requireNotFuture("effective date", date, context.now);
    }
    const milestone = requireMilestones(deal).find((candidate) => candidate.key === key);
    const label = milestone?.label ?? "Effective date";
    const previousDate = milestone?.dueDate ?? deal.effectiveDate!;
    const patch = getDeadlinePatch(key, date);
    const updated = { ...deal, ...patch };
    if (updated.targetCloseDate! < updated.effectiveDate!) {
      throw new DealRuleError("The closing date can't be before the effective date.");
    }
    return {
      patch,
      event: {
        eventType: "MILESTONE",
        body: `${label} moved ${formatDate(previousDate)} → ${formatDate(date)}: ${reason}`,
      },
    };
  });
}

/**
 * Applies one change and its timeline entry atomically. The row lock makes a
 * second concurrent change validate against the first one's result.
 */
async function changeDeal(
  db: Database,
  { dealId, viewerId, now, expectedVersion }: ChangeContext,
  decide: (deal: DealRow) => DealChange,
): Promise<void> {
  await db.transaction(async (tx) => {
    const [viewer] = await tx.select().from(agents).where(eq(agents.id, viewerId));
    const [deal] = await tx.select().from(deals).where(eq(deals.id, dealId)).for("update");
    if (!viewer || !deal || !canAccess(viewer, deal)) {
      throw new DealRuleError("That deal isn't in your pipeline.");
    }

    if (expectedVersion && expectedVersion !== deal.updatedAt.toISOString()) {
      throw new DealRuleError(
        "This deal changed while you had it open. Check the latest values, then save again.",
      );
    }

    const { patch, event } = decide(deal);
    const activityPatch = countsAsActivity(event.eventType, viewer.role)
      ? { lastActivityAt: now }
      : {};
    await tx
      .update(deals)
      .set({ ...patch, ...activityPatch, updatedAt: now })
      .where(eq(deals.id, dealId));
    await tx
      .insert(dealEvents)
      .values({ ...event, dealId, actorName: viewer.name, createdAt: now });
  });
}

function canAccess(viewer: AgentRow, deal: DealRow): boolean {
  return viewer.role === "manager" || deal.agentId === viewer.id;
}

function requireActive(deal: DealRow): void {
  if (!isActiveStage(deal.stage)) {
    throw new DealRuleError(`This deal is ${STAGE_LABELS[deal.stage]}. You can still add notes.`);
  }
}

function requireNotFuture(label: string, date: IsoDate | undefined, now: Date): void {
  if (date && date > toBusinessDate(now)) {
    throw new DealRuleError(`The ${label} can't be in the future.`);
  }
}

function requireMilestones(deal: DealRow) {
  if (deal.stage !== "UNDER_CONTRACT") {
    throw new DealRuleError("Contract deadlines only apply while a deal is Under Contract.");
  }
  return getMilestones(deal);
}

function getStagePatch(deal: DealRow, toStage: Stage, input: TransitionInput): Partial<DealRow> {
  const noNextStep = { nextStepText: null, nextStepDueAt: null, nextStepOwner: null };
  switch (toStage) {
    case "OFFER_SENT":
    case "NEGOTIATING":
      return { offerPrice: input.offerPrice ?? deal.offerPrice };
    case "UNDER_CONTRACT":
      return getContractPatch(deal, input);
    case "CLOSED":
      return { ...noNextStep, closedAt: input.closedAt };
    case "DEAD":
      return { ...noNextStep, lostReason: input.lostReason };
    case "EVALUATING":
      return deal.stage === "DEAD" ? RESET_FOR_REOPEN : {};
    case "LEAD":
      return {};
  }
}

/** A revived deal starts a new negotiation, so the old contract no longer applies. */
const RESET_FOR_REOPEN = {
  lostReason: null,
  effectiveDate: null,
  targetCloseDate: null,
  emdDueOverride: null,
  inspectionDueOverride: null,
  titleDueOverride: null,
  emdDone: false,
  inspectionDone: false,
  titleClear: false,
} satisfies Partial<DealRow>;

function getContractPatch(deal: DealRow, input: TransitionInput): Partial<DealRow> {
  const effectiveDate = input.effectiveDate ?? deal.effectiveDate!;
  const targetCloseDate = input.targetCloseDate ?? deal.targetCloseDate!;
  // A new signature is a new contract, so nothing on it has been completed yet.
  const milestonePatch =
    effectiveDate === deal.effectiveDate
      ? {}
      : {
          ...getDeadlinePatch("effective", effectiveDate),
          emdDone: false,
          inspectionDone: false,
          titleClear: false,
        };
  return {
    offerPrice: input.offerPrice ?? deal.offerPrice,
    ...milestonePatch,
    ...(targetCloseDate === deal.targetCloseDate
      ? {}
      : getDeadlinePatch("closing", targetCloseDate)),
  };
}

function describeMove(toStage: Stage, input: TransitionInput): string {
  const details = [
    input.lostReason && LOST_REASON_LABELS[input.lostReason],
    input.offerPrice && `Price ${formatMoney(input.offerPrice)}`,
    input.effectiveDate && `Effective ${formatDate(input.effectiveDate)}`,
    input.targetCloseDate && `Closing ${formatDate(input.targetCloseDate)}`,
    input.closedAt && `Closed ${formatDate(input.closedAt)}`,
    input.note,
  ].filter(Boolean);
  return details.join(" · ") || `Moved to ${STAGE_LABELS[toStage]}`;
}

function describeAmount(amount: number | null): string {
  return amount === null ? "none" : formatMoney(amount);
}
