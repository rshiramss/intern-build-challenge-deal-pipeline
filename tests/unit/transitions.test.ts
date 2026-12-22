import { describe, expect, test } from "vitest";
import { STAGES, type Stage } from "@/domain/stages";
import { validateTransition, type TransitionInput } from "@/domain/transitions";
import { makeContractDeal, makeDeal } from "./fixtures";

const CONTRACT: TransitionInput = {
  offerPrice: 150_000,
  effectiveDate: "2026-03-10",
  targetCloseDate: "2026-04-01",
};

const COMPLETE_INPUT: TransitionInput = {
  ...CONTRACT,
  closedAt: "2026-04-01",
  lostReason: "SELLER_GHOSTED",
  note: "Seller countered",
};

describe("validateTransition", () => {
  test("allows exactly the documented moves when every field is supplied", () => {
    const allowedMoves = STAGES.flatMap((from) =>
      STAGES.filter(
        (to) => validateTransition(makeDeal({ stage: from }), to, COMPLETE_INPUT).isAllowed,
      ).map((to) => `${from} > ${to}`),
    );

    expect(allowedMoves.toSorted()).toEqual(
      [
        "LEAD > EVALUATING",
        "EVALUATING > OFFER_SENT",
        "OFFER_SENT > NEGOTIATING",
        "NEGOTIATING > UNDER_CONTRACT",
        "UNDER_CONTRACT > CLOSED",
        "EVALUATING > UNDER_CONTRACT",
        "OFFER_SENT > UNDER_CONTRACT",
        "NEGOTIATING > EVALUATING",
        "OFFER_SENT > EVALUATING",
        "UNDER_CONTRACT > NEGOTIATING",
        "LEAD > DEAD",
        "EVALUATING > DEAD",
        "OFFER_SENT > DEAD",
        "NEGOTIATING > DEAD",
        "UNDER_CONTRACT > DEAD",
        "DEAD > EVALUATING",
      ].toSorted(),
    );
  });

  test.each<[Stage, Stage, TransitionInput, string[]]>([
    ["EVALUATING", "OFFER_SENT", {}, ["offerPrice"]],
    ["EVALUATING", "OFFER_SENT", { offerPrice: 0 }, ["offerPrice"]],
    ["OFFER_SENT", "NEGOTIATING", { offerPrice: 1 }, ["note"]],
    ["OFFER_SENT", "NEGOTIATING", { offerPrice: 1, note: "   " }, ["note"]],
    ["EVALUATING", "UNDER_CONTRACT", { offerPrice: 1 }, ["effectiveDate", "targetCloseDate"]],
    ["UNDER_CONTRACT", "CLOSED", {}, ["closedAt"]],
    ["NEGOTIATING", "DEAD", {}, ["lostReason"]],
    ["DEAD", "EVALUATING", {}, ["note"]],
  ])("blocks %s to %s with %o until %o is supplied", (from, to, input, missingFields) => {
    const result = validateTransition(makeDeal({ stage: from }), to, input);
    expect(result).toMatchObject({ isAllowed: false, missingFields });
  });

  test("explains why a lead can't jump straight to contract", () => {
    const result = validateTransition(makeDeal({ stage: "LEAD" }), "UNDER_CONTRACT", CONTRACT);
    expect(result).toMatchObject({
      message: "Evaluate property and record an offer price before moving to Under Contract.",
    });
  });

  test("evaluating a lead needs either known motivation or a contact note", () => {
    const uncontacted = makeDeal({ stage: "LEAD", motivationNote: null });
    const motivated = makeDeal({ stage: "LEAD" });

    expect(validateTransition(uncontacted, "EVALUATING", {}).isAllowed).toBe(false);
    expect(validateTransition(uncontacted, "EVALUATING", { note: "Called" }).isAllowed).toBe(true);
    expect(validateTransition(motivated, "EVALUATING", {}).isAllowed).toBe(true);
  });

  test("reuses the offer price already on the deal", () => {
    const deal = makeDeal({ stage: "OFFER_SENT", offerPrice: 150_000 });
    expect(validateTransition(deal, "NEGOTIATING", { note: "Countered" }).isAllowed).toBe(true);
  });

  test("rejects a closing date before the effective date", () => {
    const input = { ...CONTRACT, targetCloseDate: "2026-03-09" };
    const result = validateTransition(makeDeal({ stage: "NEGOTIATING" }), "UNDER_CONTRACT", input);
    expect(result.isAllowed).toBe(false);
  });

  test("keeps closed deals locked", () => {
    const result = validateTransition(
      makeContractDeal({ stage: "CLOSED" }),
      "DEAD",
      COMPLETE_INPUT,
    );
    expect(result).toMatchObject({ message: expect.stringContaining("locked") });
  });
});
