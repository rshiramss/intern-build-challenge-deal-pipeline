CREATE TYPE "public"."agent_role" AS ENUM('agent', 'manager');--> statement-breakpoint
CREATE TYPE "public"."event_type" AS ENUM('STAGE_CHANGE', 'NOTE', 'CALL', 'TEXT', 'EMAIL', 'NEXT_STEP', 'OFFER', 'MILESTONE');--> statement-breakpoint
CREATE TYPE "public"."lost_reason" AS ENUM('PRICE_TOO_FAR_APART', 'SELLER_GHOSTED', 'SOLD_TO_COMPETITOR', 'INSPECTION_REHAB_ISSUE', 'TITLE_LIEN_ISSUE', 'BUYER_FALLOUT', 'SELLER_CHANGED_MIND');--> statement-breakpoint
CREATE TYPE "public"."stage" AS ENUM('LEAD', 'EVALUATING', 'OFFER_SENT', 'NEGOTIATING', 'UNDER_CONTRACT', 'CLOSED', 'DEAD');--> statement-breakpoint
CREATE TABLE "agents" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"role" "agent_role" NOT NULL
);
--> statement-breakpoint
CREATE TABLE "deal_events" (
	"id" serial PRIMARY KEY NOT NULL,
	"deal_id" text NOT NULL,
	"actor_name" text NOT NULL,
	"event_type" "event_type" NOT NULL,
	"from_stage" "stage",
	"to_stage" "stage",
	"body" text NOT NULL,
	"created_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "deals" (
	"id" text PRIMARY KEY NOT NULL,
	"address" text NOT NULL,
	"city" text NOT NULL,
	"state" text NOT NULL,
	"zip" text NOT NULL,
	"property_type" text NOT NULL,
	"beds" integer NOT NULL,
	"baths" real NOT NULL,
	"sqft" integer NOT NULL,
	"year_built" integer NOT NULL,
	"lot_sqft" integer NOT NULL,
	"list_price" integer NOT NULL,
	"arv_estimate" integer NOT NULL,
	"repair_estimate" integer NOT NULL,
	"rent_estimate_monthly" integer NOT NULL,
	"source" text NOT NULL,
	"seller_name" text NOT NULL,
	"seller_phone" text NOT NULL,
	"motivation_note" text,
	"agent_id" text NOT NULL,
	"stage" "stage" NOT NULL,
	"lost_reason" "lost_reason",
	"offer_price" integer,
	"expected_exit_price" integer,
	"effective_date" date,
	"target_close_date" date,
	"closed_at" date,
	"emd_due_override" date,
	"inspection_due_override" date,
	"title_due_override" date,
	"emd_done" boolean DEFAULT false NOT NULL,
	"inspection_done" boolean DEFAULT false NOT NULL,
	"title_clear" boolean DEFAULT false NOT NULL,
	"next_step_text" text,
	"next_step_due_at" date,
	"next_step_owner" text,
	"stage_entered_at" timestamp with time zone NOT NULL,
	"last_activity_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "deal_events" ADD CONSTRAINT "deal_events_deal_id_deals_id_fk" FOREIGN KEY ("deal_id") REFERENCES "public"."deals"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "deals" ADD CONSTRAINT "deals_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "public"."agents"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "deal_events_deal_id_idx" ON "deal_events" USING btree ("deal_id","created_at");--> statement-breakpoint
CREATE INDEX "deals_agent_id_idx" ON "deals" USING btree ("agent_id");