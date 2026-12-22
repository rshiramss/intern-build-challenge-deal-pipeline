import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, test } from "vitest";
import { connect, type Database } from "@/db/client";
import { deals } from "@/db/schema";
import { findDealEvents, findDeals, findStageChanges } from "@/server/deal-queries";
import {
  changeDeadline,
  logActivity,
  moveStage,
  setMilestoneDone,
  setNextStep,
  updateNumbers,
} from "@/server/deal-service";
import { seedDatabase } from "@/seed/seed-database";
import { NOW } from "../unit/fixtures";

const SEEDED_AT = new Date(NOW.getTime() - 60_000);

let db: Database;
let close: () => Promise<void>;

beforeAll(async () => {
  const connection = await connect(process.env.TEST_DATABASE_URL ?? "pglite:memory");
  await connection.migrate();
  ({ db, close } = connection);
});
beforeEach(() => seedDatabase(db, SEEDED_AT));
afterAll(() => close());

const asDaniel = (dealId: string) => ({ dealId, viewerId: "daniel", now: NOW });

async function getDeal(dealId: string) {
  const [deal] = await db.select().from(deals).where(eq(deals.id, dealId));
  return deal;
}

describe("moveStage", () => {
  test("saves the new stage, its fields and a timeline entry", async () => {
    await moveStage(db, asDaniel("P001"), "OFFER_SENT", { offerPrice: 140_000 });

    expect(await getDeal("P001")).toMatchObject({
      stage: "OFFER_SENT",
      offerPrice: 140_000,
      stageEnteredAt: NOW,
      lastActivityAt: NOW,
    });
    const [latest] = await findDealEvents(db, "P001");
    expect(latest).toMatchObject({
      actorName: "Daniel",
      eventType: "STAGE_CHANGE",
      fromStage: "EVALUATING",
      toStage: "OFFER_SENT",
    });
  });

  test("a refused move changes nothing", async () => {
    const before = await getDeal("P007");
    const move = moveStage(db, asDaniel("P007"), "UNDER_CONTRACT", { offerPrice: 1 });

    await expect(move).rejects.toThrow("Evaluate property");
    expect(await getDeal("P007")).toEqual(before);
  });

  test("losing a deal clears its next step, and reviving it clears the old contract", async () => {
    await moveStage(db, asDaniel("P012"), "DEAD", { lostReason: "BUYER_FALLOUT" });
    expect(await getDeal("P012")).toMatchObject({
      lostReason: "BUYER_FALLOUT",
      nextStepText: null,
    });

    await moveStage(db, asDaniel("P012"), "EVALUATING", { note: "New buyer found" });
    expect(await getDeal("P012")).toMatchObject({
      stage: "EVALUATING",
      lostReason: null,
      effectiveDate: null,
      emdDone: false,
    });
  });

  test("re-signing a contract reopens its milestones", async () => {
    await moveStage(db, asDaniel("P012"), "NEGOTIATING", { note: "Roof repair credit" });
    await moveStage(db, asDaniel("P012"), "UNDER_CONTRACT", { effectiveDate: "2026-03-10" });
    expect(await getDeal("P012")).toMatchObject({ emdDone: false, inspectionDone: false });
  });

  test("amending a contract without re-signing keeps finished milestones", async () => {
    await moveStage(db, asDaniel("P012"), "NEGOTIATING", { note: "Roof repair credit" });
    await moveStage(db, asDaniel("P012"), "UNDER_CONTRACT", { offerPrice: 220_000 });
    expect(await getDeal("P012")).toMatchObject({ emdDone: true, inspectionDone: true });
  });

  test("refuses an effective date in the future", async () => {
    const move = moveStage(db, asDaniel("P003"), "UNDER_CONTRACT", {
      effectiveDate: "2026-03-11",
      targetCloseDate: "2026-04-11",
    });
    await expect(move).rejects.toThrow("effective date can't be in the future");
  });

  test("refuses a closing date in the future", async () => {
    const move = moveStage(db, asDaniel("P022"), "CLOSED", { closedAt: "2026-03-11" });
    await expect(move).rejects.toThrow("future");
  });
});

describe("stale forms", () => {
  test("a change based on an old version is refused; the current version is accepted", async () => {
    const seenVersion = (await getDeal("P003")).updatedAt.toISOString();
    const numbers = { expectedExitPrice: 264_000, arvEstimate: 449_000, repairEstimate: 56_000 };
    const daniel = { ...asDaniel("P003"), expectedVersion: seenVersion };
    await updateNumbers(db, { ...daniel, viewerId: "priya" }, { ...numbers, offerPrice: 250_000 });

    const staleSave = updateNumbers(db, daniel, { ...numbers, offerPrice: 240_000 });

    await expect(staleSave).rejects.toThrow("changed while you had it open");
    expect((await getDeal("P003")).offerPrice).toBe(250_000);
  });
});

describe("access", () => {
  test("an agent cannot change another agent's deal, but the manager can", async () => {
    await expect(logActivity(db, asDaniel("P029"), "NOTE", "Hi")).rejects.toThrow("your pipeline");
    await logActivity(db, { ...asDaniel("P029"), viewerId: "priya" }, "NOTE", "Any news?");
    expect((await findDealEvents(db, "P029"))[0].actorName).toBe("Priya");
  });

  test("queries scope deals and stage changes to one agent", async () => {
    expect(await findDeals(db, "marco")).toHaveLength(8);
    expect(await findDeals(db)).toHaveLength(30);
    const marcoDealIds = new Set((await findStageChanges(db, "marco")).map(({ dealId }) => dealId));
    expect(marcoDealIds.size).toBe(8);
  });
});

describe("staleness clock", () => {
  test("a logged call resets it; a reschedule or a manager note does not", async () => {
    const { lastActivityAt } = await getDeal("P002");

    await setNextStep(db, asDaniel("P002"), {
      text: "Follow Up",
      dueAt: "2026-03-20",
      owner: "Daniel",
    });
    await logActivity(db, { ...asDaniel("P002"), viewerId: "priya" }, "NOTE", "Any news?");
    expect((await getDeal("P002")).lastActivityAt).toEqual(lastActivityAt);

    await logActivity(db, asDaniel("P002"), "CALL", "Spoke to Curtis");
    expect((await getDeal("P002")).lastActivityAt).toEqual(NOW);
  });
});

describe("contract deadlines", () => {
  test("checking off a milestone and moving a deadline are saved with a reason", async () => {
    await setMilestoneDone(db, asDaniel("P009"), "emd", true);
    await changeDeadline(
      db,
      asDaniel("P009"),
      "inspection",
      "2026-03-20",
      "Seller agreed to extend",
    );

    expect(await getDeal("P009")).toMatchObject({
      emdDone: true,
      inspectionDueOverride: "2026-03-20",
    });
    const bodies = (await findDealEvents(db, "P009")).map(({ body }) => body);
    expect(bodies).toContainEqual(expect.stringContaining("Seller agreed to extend"));
  });

  test("refuses to close before the contract was signed", async () => {
    const change = changeDeadline(db, asDaniel("P009"), "closing", "2026-01-01", "Typo");
    await expect(change).rejects.toThrow("before the effective date");
  });

  test("do not apply outside Under Contract", async () => {
    await expect(setMilestoneDone(db, asDaniel("P001"), "emd", true)).rejects.toThrow(
      "Under Contract",
    );
  });
});

describe("updateNumbers", () => {
  const numbers = {
    offerPrice: 200_000,
    expectedExitPrice: null,
    arvEstimate: 300_000,
    repairEstimate: 1,
  };

  test("records what changed", async () => {
    await updateNumbers(db, asDaniel("P001"), numbers);
    expect((await findDealEvents(db, "P001"))[0].body).toContain("Offer none → $200,000");
  });

  test("keeps an offer price on deals that already have an offer out", async () => {
    const change = updateNumbers(db, asDaniel("P004"), { ...numbers, offerPrice: null });
    await expect(change).rejects.toThrow("needs an offer price");
  });

  test("leaves finished deals alone", async () => {
    await expect(updateNumbers(db, asDaniel("P006"), numbers)).rejects.toThrow("Closed");
  });
});

test("a next step can't be scheduled in the past", async () => {
  const change = setNextStep(db, asDaniel("P001"), {
    text: "Follow Up",
    dueAt: "2026-03-09",
    owner: "TC",
  });
  await expect(change).rejects.toThrow("today or a later date");
});
