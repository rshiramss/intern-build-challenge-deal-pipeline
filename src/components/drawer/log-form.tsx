"use client";

import { LOGGABLE_EVENT_TYPES } from "@/domain/deal";
import { logActivityAction } from "@/server/actions";
import { ActionForm, type DealFormIds } from "./action-form";
import { EVENT_LABELS } from "./event-labels";
import { LOG_BODY_ID } from "./field-ids";

export function LogForm(ids: DealFormIds) {
  return (
    <ActionForm {...ids} action={logActivityAction} submitLabel="Add to timeline">
      <fieldset className="flex flex-wrap gap-2">
        <legend className="sr-only">Activity type</legend>
        {LOGGABLE_EVENT_TYPES.map((eventType) => (
          <label
            key={eventType}
            className="button px-3 has-checked:border-ink has-checked:bg-ink has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-action"
          >
            <input
              type="radio"
              name="eventType"
              value={eventType}
              defaultChecked={eventType === "CALL"}
              className="sr-only"
            />
            {EVENT_LABELS[eventType]}
          </label>
        ))}
      </fieldset>
      <textarea
        id={LOG_BODY_ID}
        name="body"
        rows={2}
        required
        aria-label="What happened"
        placeholder="What happened?"
        className="field placeholder:text-muted"
      />
    </ActionForm>
  );
}
