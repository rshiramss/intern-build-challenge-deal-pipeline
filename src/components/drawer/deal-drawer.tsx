import type { ReactNode } from "react";
import { getDb } from "@/db/client";
import type { DealRow } from "@/db/schema";
import { daysSince, toBusinessDate } from "@/domain/dates";
import { formatDate } from "@/domain/format";
import { isOverdueReason } from "@/domain/health";
import type { WithHealth } from "@/domain/pipeline";
import { isActiveStage, LOST_REASON_LABELS, STAGE_LABELS } from "@/domain/stages";
import { findDealEvents } from "@/server/deal-queries";
import { DrawerDialog } from "./drawer-dialog";
import { LOG_BODY_ID } from "./field-ids";
import { LogForm } from "./log-form";
import { MilestonesPanel } from "./milestones-panel";
import { NextStepForm } from "./next-step-form";
import { NumbersPanel } from "./numbers-panel";
import { StageControl } from "./stage-control";
import { Timeline } from "./timeline";

const TITLE_ID = "deal-title";

interface DealDrawerProps {
  deal: WithHealth<DealRow>;
  viewerId: string;
  agentName: string;
  closeHref: string;
  isLogFocused?: boolean;
  now: Date;
}

/** One deal's full story: what to do, the numbers, and everything that happened. */
export async function DealDrawer({
  deal,
  viewerId,
  agentName,
  closeHref,
  isLogFocused = false,
  now,
}: DealDrawerProps) {
  const events = await findDealEvents(await getDb(), deal.id);
  const today = toBusinessDate(now);
  const isActive = isActiveStage(deal.stage);
  // Selects ignore new defaults, so remount the form, but only when its own values change.
  const nextStepKey = [deal.nextStepText, deal.nextStepDueAt, deal.nextStepOwner].join("|");

  return (
    <DrawerDialog
      key={deal.id}
      labelledBy={TITLE_ID}
      closeHref={closeHref}
      focusId={isLogFocused ? LOG_BODY_ID : undefined}
    >
      <header className="px-4 pt-5 pb-4 sm:px-5">
        <h2 id={TITLE_ID} className="text-2xl leading-tight font-extrabold">
          {deal.address}
        </h2>
        <p className="text-muted">
          {deal.city}, {deal.state} {deal.zip}
        </p>
        <HealthReasons deal={deal} />
      </header>

      <div className="grid gap-3 px-2 pb-6 sm:px-3">
        <Section title={`${STAGE_LABELS[deal.stage]}, ${describeTimeInStage(deal, now)}`}>
          {deal.lostReason && (
            <p className="mb-3">Lost because: {LOST_REASON_LABELS[deal.lostReason]}</p>
          )}
          <StageControl key={deal.stage} deal={deal} viewerId={viewerId} today={today} />
        </Section>
        {isActive && (
          <Section title="Next step">
            {deal.nextStepText && deal.nextStepDueAt && (
              <p className="mb-3">
                {deal.nextStepText} by {formatDate(deal.nextStepDueAt)}, owned by{" "}
                {deal.nextStepOwner}
              </p>
            )}
            <NextStepForm
              key={nextStepKey}
              deal={deal}
              viewerId={viewerId}
              agentName={agentName}
              today={today}
            />
          </Section>
        )}
        <Section title="Log activity">
          <LogForm dealId={deal.id} viewerId={viewerId} />
        </Section>
        {deal.stage === "UNDER_CONTRACT" && (
          <Section title="Contract deadlines">
            <MilestonesPanel deal={deal} viewerId={viewerId} today={today} />
          </Section>
        )}
        <Section title="Numbers">
          <NumbersPanel deal={deal} viewerId={viewerId} />
        </Section>
        <Section title="Seller and property">
          <p>
            <strong>{deal.sellerName}</strong>,{" "}
            <a
              href={`tel:${deal.sellerPhone.replace(/\D/g, "")}`}
              className="text-action underline"
            >
              {deal.sellerPhone}
            </a>
          </p>
          {deal.motivationNote && <p>{deal.motivationNote}</p>}
          <p className="mt-2 text-sm text-muted">
            {deal.propertyType}, {deal.beds} bed, {deal.baths} bath,{" "}
            {deal.sqft.toLocaleString("en-US")} sq ft, built {deal.yearBuilt}. Agent: {agentName}.
            Source: {deal.source}.
          </p>
        </Section>
        <Section title="Timeline">
          <Timeline events={events} />
        </Section>
      </div>
    </DrawerDialog>
  );
}

function HealthReasons({ deal }: { deal: WithHealth<DealRow> }) {
  if (deal.health.reasons.length === 0) {
    return null;
  }
  return (
    <ul aria-label="Why this deal is flagged" className="mt-3 flex flex-wrap gap-2">
      {deal.health.reasons.map((reason) => (
        <li
          key={reason.label}
          className={`rounded-md px-2.5 py-1 text-sm font-bold ${
            isOverdueReason(reason) ? "bg-overdue text-white" : "bg-risk-soft text-risk"
          }`}
        >
          {reason.label}
        </li>
      ))}
    </ul>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="panel">
      <h3 className="mb-3 text-lg leading-tight font-bold">{title}</h3>
      {children}
    </section>
  );
}

function describeTimeInStage(deal: DealRow, now: Date): string {
  const days = daysSince(deal.stageEnteredAt, now);
  if (days === 0) {
    return "since today";
  }
  return days === 1 ? "1 day" : `${days} days`;
}
