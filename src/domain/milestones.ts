import { addDays, type IsoDate } from "./dates";
import type { Deal } from "./deal";

export const EMD_DAYS_AFTER_EFFECTIVE = 3;
export const INSPECTION_DAYS_AFTER_EFFECTIVE = 7;
export const TITLE_DAYS_BEFORE_CLOSE = 5;

export type MilestoneKey = "emd" | "inspection" | "title" | "closing";

export interface Milestone {
  key: MilestoneKey;
  label: string;
  dueDate: IsoDate;
  isDone: boolean;
  isOverridden: boolean;
  /** How the date was derived, shown so no deadline is a mystery. */
  rule: string;
}

export type ContractFields = Pick<
  Deal,
  | "effectiveDate"
  | "targetCloseDate"
  | "emdDueOverride"
  | "inspectionDueOverride"
  | "titleDueOverride"
  | "emdDone"
  | "inspectionDone"
  | "titleClear"
>;

/** Contract deadlines, always computed from the anchor dates. Empty without them. */
export function getMilestones(contract: ContractFields): Milestone[] {
  const { effectiveDate, targetCloseDate } = contract;
  if (!effectiveDate || !targetCloseDate) {
    return [];
  }

  return [
    {
      key: "emd",
      label: "EMD",
      dueDate: contract.emdDueOverride ?? addDays(effectiveDate, EMD_DAYS_AFTER_EFFECTIVE),
      isDone: contract.emdDone,
      isOverridden: contract.emdDueOverride !== null,
      rule: `Effective date + ${EMD_DAYS_AFTER_EFFECTIVE} days`,
    },
    {
      key: "inspection",
      label: "Inspection",
      dueDate:
        contract.inspectionDueOverride ?? addDays(effectiveDate, INSPECTION_DAYS_AFTER_EFFECTIVE),
      isDone: contract.inspectionDone,
      isOverridden: contract.inspectionDueOverride !== null,
      rule: `Effective date + ${INSPECTION_DAYS_AFTER_EFFECTIVE} days`,
    },
    {
      key: "title",
      label: "Title clear",
      dueDate: contract.titleDueOverride ?? addDays(targetCloseDate, -TITLE_DAYS_BEFORE_CLOSE),
      isDone: contract.titleClear,
      isOverridden: contract.titleDueOverride !== null,
      rule: `Closing date − ${TITLE_DAYS_BEFORE_CLOSE} days`,
    },
    {
      key: "closing",
      label: "Closing",
      dueDate: targetCloseDate,
      // Closing is completed by moving the deal to CLOSED, never by a checkbox.
      isDone: false,
      isOverridden: false,
      rule: "Set in the contract",
    },
  ];
}

export type DeadlineKey = "effective" | MilestoneKey;

type DeadlinePatch = Partial<
  Pick<
    Deal,
    | "effectiveDate"
    | "targetCloseDate"
    | "emdDueOverride"
    | "inspectionDueOverride"
    | "titleDueOverride"
  >
>;

/**
 * Fields to change when one deadline moves. Moving an anchor date drops the
 * overrides hanging off it, because they were agreed against the old anchor.
 */
export function getDeadlinePatch(key: DeadlineKey, date: IsoDate): DeadlinePatch {
  switch (key) {
    case "effective":
      return { effectiveDate: date, emdDueOverride: null, inspectionDueOverride: null };
    case "closing":
      return { targetCloseDate: date, titleDueOverride: null };
    case "emd":
      return { emdDueOverride: date };
    case "inspection":
      return { inspectionDueOverride: date };
    case "title":
      return { titleDueOverride: date };
  }
}
