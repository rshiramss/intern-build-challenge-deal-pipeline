"use client";

import type { DealRow } from "@/db/schema";
import { daysBetween, type IsoDate } from "@/domain/dates";
import { formatDate } from "@/domain/format";
import { DUE_SOON_DAYS } from "@/domain/health";
import { getMilestones, type Milestone } from "@/domain/milestones";
import { changeDeadlineAction, setMilestoneAction } from "@/server/actions";
import { ActionForm, Field } from "./action-form";

interface MilestonesPanelProps {
  deal: DealRow;
  viewerId: string;
  today: IsoDate;
}

export function MilestonesPanel({ deal, viewerId, today }: MilestonesPanelProps) {
  const milestones = getMilestones(deal);
  return (
    <>
      <p className="text-sm text-muted">
        Effective date {formatDate(deal.effectiveDate!)}. Deadlines count from it.
      </p>
      <ul className="mt-2 divide-y divide-line">
        {milestones.map((milestone) => (
          <li key={milestone.key} className="flex items-center justify-between gap-3 py-2.5">
            <div>
              <p className="font-semibold">
                {milestone.label}, {formatDate(milestone.dueDate)}
              </p>
              <p className="text-sm text-muted">
                {milestone.isOverridden ? "Changed by hand, see timeline" : milestone.rule}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-3">
              <MilestoneStatus milestone={milestone} today={today} />
              {milestone.key !== "closing" && (
                <ActionForm
                  action={setMilestoneAction}
                  dealId={deal.id}
                  viewerId={viewerId}
                  expectedVersion={deal.updatedAt.toISOString()}
                  submitLabel={milestone.isDone ? "Undo" : "Mark done"}
                  submitClassName="px-3"
                >
                  <input type="hidden" name="key" value={milestone.key} />
                  <input type="hidden" name="isDone" value={String(!milestone.isDone)} />
                </ActionForm>
              )}
            </div>
          </li>
        ))}
      </ul>
      <details>
        <summary className="py-2 text-sm font-semibold text-action">Change a date</summary>
        <div className="pt-2">
          <ActionForm
            action={changeDeadlineAction}
            dealId={deal.id}
            viewerId={viewerId}
            expectedVersion={deal.updatedAt.toISOString()}
            submitLabel="Save date"
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Which date">
                <select name="key" className="field">
                  <option value="effective">Effective date</option>
                  {milestones.map(({ key, label }) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="New date">
                <input name="date" type="date" required className="field" />
              </Field>
            </div>
            <Field label="Reason">
              <input name="reason" required className="field" />
            </Field>
          </ActionForm>
        </div>
      </details>
    </>
  );
}

function MilestoneStatus({ milestone, today }: { milestone: Milestone; today: IsoDate }) {
  if (milestone.isDone) {
    return <span className="text-sm font-semibold text-ok">✓ Done</span>;
  }
  const daysLeft = daysBetween(today, milestone.dueDate);
  if (daysLeft < 0) {
    return <span className="text-sm font-semibold text-overdue">! {-daysLeft}d overdue</span>;
  }
  const color = daysLeft <= DUE_SOON_DAYS ? "font-semibold text-risk" : "text-muted";
  return (
    <span className={`text-sm ${color}`}>{daysLeft === 0 ? "Today" : `${daysLeft}d left`}</span>
  );
}
