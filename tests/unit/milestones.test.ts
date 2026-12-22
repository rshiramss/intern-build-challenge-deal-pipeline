import { describe, expect, test } from "vitest";
import { getDeadlinePatch, getMilestones, type ContractFields } from "@/domain/milestones";
import { makeContractDeal, makeDeal } from "./fixtures";

const contract = makeContractDeal({ effectiveDate: "2026-03-10", targetCloseDate: "2026-04-03" });

function getDueDates(fields: ContractFields) {
  return Object.fromEntries(getMilestones(fields).map(({ key, dueDate }) => [key, dueDate]));
}

describe("getMilestones", () => {
  test("derives every deadline from the two anchor dates", () => {
    expect(getDueDates(contract)).toEqual({
      emd: "2026-03-13",
      inspection: "2026-03-17",
      title: "2026-03-29",
      closing: "2026-04-03",
    });
  });

  test("returns nothing before a contract exists", () => {
    expect(getMilestones(makeDeal())).toEqual([]);
  });

  test("an override replaces only its own deadline", () => {
    const extended = { ...contract, ...getDeadlinePatch("inspection", "2026-03-20") };
    expect(getDueDates(extended)).toEqual({
      ...getDueDates(contract),
      inspection: "2026-03-20",
    });
  });

  test("moving the effective date recomputes EMD and inspection and drops their overrides", () => {
    const extended = { ...contract, ...getDeadlinePatch("inspection", "2026-03-20") };
    const shifted = { ...extended, ...getDeadlinePatch("effective", "2026-03-12") };
    expect(getDueDates(shifted)).toMatchObject({
      emd: "2026-03-15",
      inspection: "2026-03-19",
      title: "2026-03-29",
    });
  });

  test("moving the closing date recomputes title and leaves inspection alone", () => {
    const shifted = { ...contract, ...getDeadlinePatch("closing", "2026-04-10") };
    expect(getDueDates(shifted)).toMatchObject({
      inspection: "2026-03-17",
      title: "2026-04-05",
      closing: "2026-04-10",
    });
  });
});
