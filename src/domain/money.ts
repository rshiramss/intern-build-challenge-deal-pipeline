import type { Deal } from "./deal";

/** Investors' "70% rule": pay at most 70% of ARV, less repairs and the fee. */
export const MAO_ARV_RATIO = 0.7;
export const ASSUMED_FEE = 10_000;

/** Offer price once one exists; the asking price stands in until then. */
export function getDealValue(deal: Pick<Deal, "offerPrice" | "listPrice">): number {
  return deal.offerPrice ?? deal.listPrice;
}

/** Expected gross profit, or null until both prices are known. */
export function getSpread(deal: Pick<Deal, "offerPrice" | "expectedExitPrice">): number | null {
  if (deal.offerPrice === null || deal.expectedExitPrice === null) {
    return null;
  }
  return deal.expectedExitPrice - deal.offerPrice;
}

/** Maximum Allowable Offer. An estimate built on two estimates. */
export function getMaxAllowableOffer(deal: Pick<Deal, "arvEstimate" | "repairEstimate">): number {
  return Math.round(deal.arvEstimate * MAO_ARV_RATIO) - deal.repairEstimate - ASSUMED_FEE;
}
