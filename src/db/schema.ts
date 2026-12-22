import {
  boolean,
  date,
  index,
  integer,
  pgEnum,
  pgTable,
  real,
  serial,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import { EVENT_TYPES } from "@/domain/deal";
import { LOST_REASONS, STAGES } from "@/domain/stages";

export const stageEnum = pgEnum("stage", STAGES);
export const lostReasonEnum = pgEnum("lost_reason", LOST_REASONS);
export const eventTypeEnum = pgEnum("event_type", EVENT_TYPES);
export const agentRoleEnum = pgEnum("agent_role", ["agent", "manager"]);

const instant = (name: string) => timestamp(name, { withTimezone: true });

export const agents = pgTable("agents", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  role: agentRoleEnum("role").notNull(),
});

export const deals = pgTable(
  "deals",
  {
    /** The seed property id (`P001`); one deal per property. */
    id: text("id").primaryKey(),
    address: text("address").notNull(),
    city: text("city").notNull(),
    state: text("state").notNull(),
    zip: text("zip").notNull(),
    propertyType: text("property_type").notNull(),
    beds: integer("beds").notNull(),
    baths: real("baths").notNull(),
    sqft: integer("sqft").notNull(),
    yearBuilt: integer("year_built").notNull(),
    lotSqft: integer("lot_sqft").notNull(),
    listPrice: integer("list_price").notNull(),
    arvEstimate: integer("arv_estimate").notNull(),
    repairEstimate: integer("repair_estimate").notNull(),
    rentEstimateMonthly: integer("rent_estimate_monthly").notNull(),
    source: text("source").notNull(),
    sellerName: text("seller_name").notNull(),
    sellerPhone: text("seller_phone").notNull(),
    motivationNote: text("motivation_note"),
    agentId: text("agent_id")
      .notNull()
      .references(() => agents.id),
    stage: stageEnum("stage").notNull(),
    lostReason: lostReasonEnum("lost_reason"),
    offerPrice: integer("offer_price"),
    expectedExitPrice: integer("expected_exit_price"),
    effectiveDate: date("effective_date"),
    targetCloseDate: date("target_close_date"),
    closedAt: date("closed_at"),
    emdDueOverride: date("emd_due_override"),
    inspectionDueOverride: date("inspection_due_override"),
    titleDueOverride: date("title_due_override"),
    emdDone: boolean("emd_done").notNull().default(false),
    inspectionDone: boolean("inspection_done").notNull().default(false),
    titleClear: boolean("title_clear").notNull().default(false),
    nextStepText: text("next_step_text"),
    nextStepDueAt: date("next_step_due_at"),
    nextStepOwner: text("next_step_owner"),
    stageEnteredAt: instant("stage_entered_at").notNull(),
    lastActivityAt: instant("last_activity_at").notNull(),
    createdAt: instant("created_at").notNull(),
    updatedAt: instant("updated_at").notNull(),
  },
  (table) => [index("deals_agent_id_idx").on(table.agentId)],
);

/** Append-only. The timeline and Priya's metrics both read from here. */
export const dealEvents = pgTable(
  "deal_events",
  {
    id: serial("id").primaryKey(),
    dealId: text("deal_id")
      .notNull()
      .references(() => deals.id),
    actorName: text("actor_name").notNull(),
    eventType: eventTypeEnum("event_type").notNull(),
    fromStage: stageEnum("from_stage"),
    toStage: stageEnum("to_stage"),
    body: text("body").notNull(),
    createdAt: instant("created_at").notNull(),
  },
  (table) => [index("deal_events_deal_id_idx").on(table.dealId, table.createdAt)],
);

export type AgentRow = typeof agents.$inferSelect;
export type DealRow = typeof deals.$inferSelect;
export type DealEventRow = typeof dealEvents.$inferSelect;
export type NewDeal = typeof deals.$inferInsert;
export type NewDealEvent = typeof dealEvents.$inferInsert;
