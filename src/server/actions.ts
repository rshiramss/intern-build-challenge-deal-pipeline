"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb } from "@/db/client";
import { LOGGABLE_EVENT_TYPES, NEXT_STEP_ACTIONS } from "@/domain/deal";
import { LOST_REASONS, STAGES } from "@/domain/stages";
import { seedDatabase } from "@/seed/seed-database";
import {
  changeDeadline,
  DealRuleError,
  logActivity,
  moveStage,
  setMilestoneDone,
  setNextStep,
  updateNumbers,
  type ChangeContext,
} from "./deal-service";

/** `error` is null when the change was saved. */
export interface ActionResult {
  error: string | null;
}

export type DealAction = (formData: FormData) => Promise<ActionResult>;

const MAX_NOTE_LENGTH = 2_000;
const MAX_PRICE = 100_000_000;

/** Blank form inputs arrive as empty strings; treat them as not supplied. */
const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess((value) => (value === "" ? undefined : value), schema.optional());

const price = z.coerce
  .number("Enter a price as a number.")
  .int("Enter prices in whole dollars.")
  .min(0, "Prices can't be negative.")
  .max(MAX_PRICE, "That price is too large.");
const date = z.iso.date("Pick a valid date.");
const text = z
  .string()
  .trim()
  .min(1, "Write something first.")
  .max(MAX_NOTE_LENGTH, `Keep it under ${MAX_NOTE_LENGTH} characters.`);

const contextFields = {
  dealId: z.string().min(1),
  viewerId: z.string().min(1),
  expectedVersion: z.string().optional(),
};

const moveSchema = z.object({
  ...contextFields,
  toStage: z.enum(STAGES),
  offerPrice: optional(price),
  effectiveDate: optional(date),
  targetCloseDate: optional(date),
  closedAt: optional(date),
  lostReason: optional(z.enum(LOST_REASONS, "Pick a reason from the list.")),
  note: optional(text),
});
const activitySchema = z.object({
  ...contextFields,
  eventType: z.enum(LOGGABLE_EVENT_TYPES),
  body: text,
});
const nextStepSchema = z.object({
  ...contextFields,
  text: z.enum(NEXT_STEP_ACTIONS, "Pick an action from the list."),
  dueAt: date,
  owner: z.string().trim().min(1).max(40),
});
const numbersSchema = z.object({
  ...contextFields,
  offerPrice: optional(price.min(1, "Enter an offer price above $0.")),
  expectedExitPrice: optional(price),
  arvEstimate: price,
  repairEstimate: price,
});
const milestoneSchema = z.object({
  ...contextFields,
  key: z.enum(["emd", "inspection", "title"]),
  isDone: z.stringbool(),
});
const deadlineSchema = z.object({
  ...contextFields,
  key: z.enum(["effective", "emd", "inspection", "title", "closing"]),
  date,
  reason: text,
});

export async function moveStageAction(formData: FormData): Promise<ActionResult> {
  return runAction(moveSchema, formData, async ({ toStage, ...input }, context) =>
    moveStage(await getDb(), context, toStage, input),
  );
}

export async function logActivityAction(formData: FormData): Promise<ActionResult> {
  return runAction(activitySchema, formData, async ({ eventType, body }, context) =>
    logActivity(await getDb(), context, eventType, body),
  );
}

export async function setNextStepAction(formData: FormData): Promise<ActionResult> {
  return runAction(nextStepSchema, formData, async (nextStep, context) =>
    setNextStep(await getDb(), context, nextStep),
  );
}

export async function updateNumbersAction(formData: FormData): Promise<ActionResult> {
  return runAction(numbersSchema, formData, async (numbers, context) =>
    updateNumbers(await getDb(), context, {
      offerPrice: numbers.offerPrice ?? null,
      expectedExitPrice: numbers.expectedExitPrice ?? null,
      arvEstimate: numbers.arvEstimate,
      repairEstimate: numbers.repairEstimate,
    }),
  );
}

export async function setMilestoneAction(formData: FormData): Promise<ActionResult> {
  return runAction(milestoneSchema, formData, async ({ key, isDone }, context) =>
    setMilestoneDone(await getDb(), context, key, isDone),
  );
}

export async function changeDeadlineAction(formData: FormData): Promise<ActionResult> {
  return runAction(deadlineSchema, formData, async ({ key, date, reason }, context) =>
    changeDeadline(await getDb(), context, key, date, reason),
  );
}

/** Replaces everything with fresh demo deals, so relative dates look current. */
export async function resetDemoAction(): Promise<ActionResult> {
  return save(async () => seedDatabase(await getDb(), new Date()));
}

type DealReference = Pick<ChangeContext, "dealId" | "viewerId" | "expectedVersion">;

async function runAction<T extends DealReference>(
  schema: z.ZodType<T>,
  formData: FormData,
  apply: (input: Omit<T, keyof DealReference>, context: ChangeContext) => Promise<void>,
): Promise<ActionResult> {
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }
  const { dealId, viewerId, expectedVersion, ...input } = parsed.data;
  return save(() => apply(input, { dealId, viewerId, expectedVersion, now: new Date() }));
}

async function save(change: () => Promise<void>): Promise<ActionResult> {
  try {
    await change();
  } catch (error) {
    if (error instanceof DealRuleError) {
      // Refresh too: a refusal often means this page was showing old values.
      revalidatePath("/", "layout");
      return { error: error.message };
    }
    console.error("Saving a change failed", error);
    return { error: "That didn't save. Check your connection and try again." };
  }
  revalidatePath("/", "layout");
  return { error: null };
}
