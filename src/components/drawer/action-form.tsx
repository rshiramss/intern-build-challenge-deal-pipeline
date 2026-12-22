"use client";

import { useState, useTransition, type ReactNode, type SubmitEvent } from "react";
import type { DealAction } from "@/server/actions";

export interface DealFormIds {
  dealId: string;
  viewerId: string;
  /** The deal's `updatedAt`. Leave out for append-only changes such as notes. */
  expectedVersion?: string;
}

interface ActionFormProps extends DealFormIds {
  action: DealAction;
  submitLabel: string;
  submitClassName?: string;
  onSaved?: () => void;
  children: ReactNode;
}

/**
 * Submits one deal change and shows its error in place. It uses onSubmit rather
 * than `<form action>` because React clears those forms even when saving fails,
 * which would throw away what Daniel typed.
 */
export function ActionForm({
  action,
  dealId,
  viewerId,
  expectedVersion,
  submitLabel,
  submitClassName = "button-primary",
  onSaved,
  children,
}: ActionFormProps) {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    startTransition(async () => {
      const result = await callAction(action, formData);
      setError(result.error);
      if (!result.error) {
        form.reset();
        onSaved?.();
      }
    });
  }

  return (
    <form onSubmit={submit} className="grid gap-3">
      <input type="hidden" name="dealId" value={dealId} />
      <input type="hidden" name="viewerId" value={viewerId} />
      {expectedVersion && <input type="hidden" name="expectedVersion" value={expectedVersion} />}
      {children}
      {error && (
        <p
          role="alert"
          className="rounded-md bg-overdue-soft px-3 py-2 text-sm font-medium text-overdue"
        >
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={isPending}
        className={`button justify-self-start ${submitClassName}`}
      >
        {isPending ? "Saving…" : submitLabel}
      </button>
    </form>
  );
}

/** A dropped connection rejects instead of returning a result; report it the same way. */
async function callAction(action: DealAction, formData: FormData) {
  try {
    return await action(formData);
  } catch {
    return { error: "That didn't save. Check your connection and try again." };
  }
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="grid content-start gap-1 text-sm font-semibold">
      {label}
      {children}
    </label>
  );
}
