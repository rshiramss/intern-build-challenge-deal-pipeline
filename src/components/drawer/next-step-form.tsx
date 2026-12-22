"use client";

import type { DealRow } from "@/db/schema";
import type { IsoDate } from "@/domain/dates";
import { NEXT_STEP_ACTIONS, PARTNER_OWNERS } from "@/domain/deal";
import { setNextStepAction } from "@/server/actions";
import { ActionForm, Field } from "./action-form";

interface NextStepFormProps {
  deal: DealRow;
  viewerId: string;
  agentName: string;
  today: IsoDate;
}

export function NextStepForm({ deal, viewerId, agentName, today }: NextStepFormProps) {
  return (
    <ActionForm
      action={setNextStepAction}
      dealId={deal.id}
      viewerId={viewerId}
      expectedVersion={deal.updatedAt.toISOString()}
      submitLabel="Save next step"
    >
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Action">
          <select name="text" required defaultValue={deal.nextStepText ?? ""} className="field">
            <option value="" disabled>
              Pick one
            </option>
            {NEXT_STEP_ACTIONS.map((action) => (
              <option key={action}>{action}</option>
            ))}
          </select>
        </Field>
        <Field label="Due">
          <input
            name="dueAt"
            type="date"
            required
            min={today}
            defaultValue={deal.nextStepDueAt ?? undefined}
            className="field"
          />
        </Field>
        <Field label="Owner">
          <select name="owner" defaultValue={deal.nextStepOwner ?? agentName} className="field">
            {[agentName, ...PARTNER_OWNERS].map((owner) => (
              <option key={owner}>{owner}</option>
            ))}
          </select>
        </Field>
      </div>
    </ActionForm>
  );
}
