"use client";

import { useState, useTransition } from "react";
import { resetDemoAction } from "@/server/actions";

/** Demo dates are set at seeding time and age; this makes them current again. */
export function DemoFooter() {
  const [isConfirming, setIsConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function resetDemo() {
    startTransition(async () => {
      const result = await resetDemoAction();
      setError(result.error);
      setIsConfirming(false);
    });
  }

  return (
    <footer className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-8 text-sm text-muted sm:px-6">
      <p>Demo with invented sellers and synthetic properties.</p>
      {isConfirming ? (
        <>
          <p>This erases every change anyone has made.</p>
          <button
            type="button"
            disabled={isPending}
            onClick={resetDemo}
            className="button button-danger"
          >
            {isPending ? "Resetting…" : "Erase and reset"}
          </button>
          <button type="button" onClick={() => setIsConfirming(false)} className="button">
            Keep changes
          </button>
        </>
      ) : (
        <button type="button" onClick={() => setIsConfirming(true)} className="min-h-11 underline">
          Reset demo data
        </button>
      )}
      {error && (
        <p role="alert" className="text-overdue">
          {error}
        </p>
      )}
    </footer>
  );
}
