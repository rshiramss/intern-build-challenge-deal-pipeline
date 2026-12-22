import type { EventType } from "@/domain/deal";

export const EVENT_LABELS: Record<EventType, string> = {
  STAGE_CHANGE: "Stage",
  NOTE: "Note",
  CALL: "Call",
  TEXT: "Text",
  EMAIL: "Email",
  NEXT_STEP: "Next step",
  OFFER: "Numbers",
  MILESTONE: "Contract",
};
