export const STAGES = [
  "LEAD",
  "EVALUATING",
  "OFFER_SENT",
  "NEGOTIATING",
  "UNDER_CONTRACT",
  "CLOSED",
  "DEAD",
] as const;
export type Stage = (typeof STAGES)[number];

export const ACTIVE_STAGES = [
  "LEAD",
  "EVALUATING",
  "OFFER_SENT",
  "NEGOTIATING",
  "UNDER_CONTRACT",
] as const satisfies readonly Stage[];
export type ActiveStage = (typeof ACTIVE_STAGES)[number];

/** The path of a deal that works out, in order. Used for the conversion funnel. */
export const FUNNEL_STAGES = [...ACTIVE_STAGES, "CLOSED"] as const satisfies readonly Stage[];

export const STAGE_LABELS: Record<Stage, string> = {
  LEAD: "Lead",
  EVALUATING: "Evaluating",
  OFFER_SENT: "Offer Sent",
  NEGOTIATING: "Negotiating",
  UNDER_CONTRACT: "Under Contract",
  CLOSED: "Closed",
  DEAD: "Dead",
};

/** Days without activity before a deal counts as stale. */
export const MAX_DAYS_STALE: Record<ActiveStage, number> = {
  LEAD: 2,
  EVALUATING: 3,
  OFFER_SENT: 3,
  NEGOTIATING: 2,
  UNDER_CONTRACT: 4,
};

export const LOST_REASONS = [
  "PRICE_TOO_FAR_APART",
  "SELLER_GHOSTED",
  "SOLD_TO_COMPETITOR",
  "INSPECTION_REHAB_ISSUE",
  "TITLE_LIEN_ISSUE",
  "BUYER_FALLOUT",
  "SELLER_CHANGED_MIND",
] as const;
export type LostReason = (typeof LOST_REASONS)[number];

export const LOST_REASON_LABELS: Record<LostReason, string> = {
  PRICE_TOO_FAR_APART: "Price Too Far Apart",
  SELLER_GHOSTED: "Seller Ghosted",
  SOLD_TO_COMPETITOR: "Sold to Competitor",
  INSPECTION_REHAB_ISSUE: "Inspection / Rehab Issue",
  TITLE_LIEN_ISSUE: "Title / Lien Issue",
  BUYER_FALLOUT: "Buyer Fallout",
  SELLER_CHANGED_MIND: "Seller Changed Mind",
};

export function isActiveStage(stage: Stage): stage is ActiveStage {
  return stage !== "CLOSED" && stage !== "DEAD";
}
