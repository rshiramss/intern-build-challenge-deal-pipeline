import type { IsoDate } from "./dates";
import type { Deal } from "./deal";
import { STAGE_LABELS, type LostReason, type Stage } from "./stages";

const ALLOWED_TRANSITIONS: Record<Stage, readonly Stage[]> = {
  LEAD: ["EVALUATING", "DEAD"],
  EVALUATING: ["OFFER_SENT", "UNDER_CONTRACT", "DEAD"],
  OFFER_SENT: ["NEGOTIATING", "UNDER_CONTRACT", "EVALUATING", "DEAD"],
  NEGOTIATING: ["UNDER_CONTRACT", "EVALUATING", "DEAD"],
  UNDER_CONTRACT: ["CLOSED", "NEGOTIATING", "DEAD"],
  CLOSED: [],
  DEAD: ["EVALUATING"],
};

export type TransitionField =
  "offerPrice" | "effectiveDate" | "targetCloseDate" | "closedAt" | "lostReason" | "note";

/** Values supplied with a move. Anything omitted falls back to the deal's own. */
export interface TransitionInput {
  offerPrice?: number;
  effectiveDate?: IsoDate;
  targetCloseDate?: IsoDate;
  closedAt?: IsoDate;
  lostReason?: LostReason;
  note?: string;
}

export type TransitionResult =
  { isAllowed: true } | { isAllowed: false; message: string; missingFields: TransitionField[] };

type TransitionDeal = Pick<
  Deal,
  "stage" | "offerPrice" | "effectiveDate" | "targetCloseDate" | "motivationNote"
>;

const MISSING_FIELD_MESSAGES: Record<TransitionField, string> = {
  offerPrice: "an offer price above $0",
  effectiveDate: "the effective date (when both sides signed)",
  targetCloseDate: "a target closing date",
  closedAt: "the date it closed",
  lostReason: "a reason the deal was lost",
  note: "a short note",
};

export function getAllowedTransitions(from: Stage): readonly Stage[] {
  return ALLOWED_TRANSITIONS[from];
}

export function isBackwardMove(from: Stage, to: Stage): boolean {
  return (
    (to === "EVALUATING" && (from === "OFFER_SENT" || from === "NEGOTIATING")) ||
    (to === "NEGOTIATING" && from === "UNDER_CONTRACT")
  );
}

/** Fields a move needs. The UI renders its form from this same list. */
export function getRequiredFields(deal: TransitionDeal, to: Stage): TransitionField[] {
  switch (to) {
    case "EVALUATING": {
      const isReopening = deal.stage === "DEAD";
      const isUncontactedLead = deal.stage === "LEAD" && !deal.motivationNote?.trim();
      return isReopening || isUncontactedLead ? ["note"] : [];
    }
    case "OFFER_SENT":
      return ["offerPrice"];
    case "NEGOTIATING":
      return ["offerPrice", "note"];
    case "UNDER_CONTRACT":
      return ["offerPrice", "effectiveDate", "targetCloseDate"];
    case "CLOSED":
      return ["closedAt"];
    case "DEAD":
      return ["lostReason"];
    case "LEAD":
      return [];
  }
}

/** Decides whether a deal may move to `to`, with a plain-English reason if not. */
export function validateTransition(
  deal: TransitionDeal,
  to: Stage,
  input: TransitionInput,
): TransitionResult {
  if (!ALLOWED_TRANSITIONS[deal.stage].includes(to)) {
    return reject(getBlockedMessage(deal.stage, to));
  }

  const values: TransitionInput = {
    ...input,
    offerPrice: input.offerPrice ?? deal.offerPrice ?? undefined,
    effectiveDate: input.effectiveDate ?? deal.effectiveDate ?? undefined,
    targetCloseDate: input.targetCloseDate ?? deal.targetCloseDate ?? undefined,
  };
  const missingFields = getRequiredFields(deal, to).filter((field) => !hasValue(values, field));
  if (missingFields.length > 0) {
    const missing = missingFields.map((field) => MISSING_FIELD_MESSAGES[field]).join(", ");
    return reject(`To move to ${STAGE_LABELS[to]}, add ${missing}.`, missingFields);
  }

  const { effectiveDate, targetCloseDate } = values;
  const isClosingBeforeSigning = to === "UNDER_CONTRACT" && targetCloseDate! < effectiveDate!;
  if (isClosingBeforeSigning) {
    return reject("The closing date can't be before the effective date.");
  }
  return { isAllowed: true };
}

function hasValue(values: TransitionInput, field: TransitionField): boolean {
  if (field === "offerPrice") {
    return (values.offerPrice ?? 0) > 0;
  }
  return Boolean(values[field]?.trim());
}

function getBlockedMessage(from: Stage, to: Stage): string {
  if (from === "CLOSED") {
    return "Closed deals are locked and can't change stage.";
  }
  if (from === "LEAD" && (to === "UNDER_CONTRACT" || to === "CLOSED")) {
    return `Evaluate property and record an offer price before moving to ${STAGE_LABELS[to]}.`;
  }
  return `A deal can't move from ${STAGE_LABELS[from]} to ${STAGE_LABELS[to]}.`;
}

function reject(message: string, missingFields: TransitionField[] = []): TransitionResult {
  return { isAllowed: false, message, missingFields };
}
