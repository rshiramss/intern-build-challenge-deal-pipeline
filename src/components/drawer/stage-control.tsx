"use client";

import { useState } from "react";
import type { DealRow } from "@/db/schema";
import type { IsoDate } from "@/domain/dates";
import { LOST_REASON_LABELS, LOST_REASONS, STAGE_LABELS, type Stage } from "@/domain/stages";
import {
  getAllowedTransitions,
  getRequiredFields,
  isBackwardMove,
  type TransitionField,
} from "@/domain/transitions";
import { moveStageAction } from "@/server/actions";
import { ActionForm, Field } from "./action-form";

interface StageControlProps {
  deal: DealRow;
  viewerId: string;
  today: IsoDate;
}

export function StageControl({ deal, viewerId, today }: StageControlProps) {
  const [selectedStage, setSelectedStage] = useState<Stage | null>(null);
  const targets = getAllowedTransitions(deal.stage);
  if (targets.length === 0) {
    return <p className="text-sm text-muted">Closed deals are locked. You can still add notes.</p>;
  }

  const requiredFields = selectedStage ? getRequiredFields(deal, selectedStage) : [];
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap gap-2">
        {targets.map((stage, index) => (
          <button
            key={stage}
            type="button"
            aria-expanded={stage === selectedStage}
            onClick={() => setSelectedStage(stage === selectedStage ? null : stage)}
            className={`button ${getButtonStyle(deal.stage, stage, index)} aria-expanded:outline-3 aria-expanded:outline-offset-2 aria-expanded:outline-ink`}
          >
            {getMoveLabel(deal.stage, stage)}
          </button>
        ))}
      </div>
      {selectedStage && (
        <ActionForm
          key={selectedStage}
          action={moveStageAction}
          dealId={deal.id}
          viewerId={viewerId}
          expectedVersion={deal.updatedAt.toISOString()}
          submitLabel={getMoveLabel(deal.stage, selectedStage)}
          submitClassName={selectedStage === "DEAD" ? "button-danger" : "button-primary"}
          onSaved={() => setSelectedStage(null)}
        >
          <input type="hidden" name="toStage" value={selectedStage} />
          {requiredFields
            .filter((field) => field !== "note")
            .map((field) => (
              <RequiredField key={field} field={field} deal={deal} today={today} />
            ))}
          <NoteField isRequired={requiredFields.includes("note")} />
        </ActionForm>
      )}
    </div>
  );
}

function getMoveLabel(from: Stage, to: Stage): string {
  if (to === "DEAD") {
    return "Mark dead";
  }
  if (from === "DEAD") {
    return "Reopen deal";
  }
  return isBackwardMove(from, to) ? `Back to ${STAGE_LABELS[to]}` : `Move to ${STAGE_LABELS[to]}`;
}

function getButtonStyle(from: Stage, to: Stage, index: number): string {
  if (to === "DEAD") {
    return "button-danger";
  }
  const isMainMove = index === 0 && !isBackwardMove(from, to);
  return isMainMove ? "button-primary" : "";
}

interface RequiredFieldProps {
  field: Exclude<TransitionField, "note">;
  deal: DealRow;
  today: IsoDate;
}

function RequiredField({ field, deal, today }: RequiredFieldProps) {
  switch (field) {
    case "offerPrice":
      return (
        <Field label="Offer price ($)">
          <input
            name={field}
            type="number"
            inputMode="numeric"
            min={1}
            required
            defaultValue={deal.offerPrice ?? undefined}
            className="field"
          />
        </Field>
      );
    case "effectiveDate":
      return (
        <Field label="Effective date (both sides signed)">
          <input
            name={field}
            type="date"
            required
            max={today}
            defaultValue={deal.effectiveDate ?? undefined}
            className="field"
          />
        </Field>
      );
    case "targetCloseDate":
      return (
        <Field label="Target closing date">
          <input
            name={field}
            type="date"
            required
            defaultValue={deal.targetCloseDate ?? undefined}
            className="field"
          />
        </Field>
      );
    case "closedAt":
      return (
        <Field label="Date closed">
          <input
            name={field}
            type="date"
            required
            max={today}
            defaultValue={today}
            className="field"
          />
        </Field>
      );
    case "lostReason":
      return (
        <Field label="Why was it lost?">
          <select name={field} required defaultValue="" className="field">
            <option value="" disabled>
              Pick a reason
            </option>
            {LOST_REASONS.map((reason) => (
              <option key={reason} value={reason}>
                {LOST_REASON_LABELS[reason]}
              </option>
            ))}
          </select>
        </Field>
      );
  }
}

function NoteField({ isRequired }: { isRequired: boolean }) {
  return (
    <Field label={isRequired ? "What happened?" : "Note (optional)"}>
      <textarea name="note" rows={2} required={isRequired} className="field" />
    </Field>
  );
}
