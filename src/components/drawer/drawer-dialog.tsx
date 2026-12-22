"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";

interface DrawerDialogProps {
  labelledBy: string;
  closeHref: string;
  /** Element to focus on opening; defaults to the first control. */
  focusId?: string;
  children: ReactNode;
}

/** Modal side panel. The native dialog supplies Escape and the focus trap. */
export function DrawerDialog({ labelledBy, closeHref, focusId, children }: DrawerDialogProps) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (!dialogRef.current?.open) {
      dialogRef.current?.showModal();
    }
    if (focusId) {
      document.getElementById(focusId)?.focus();
    }
  }, [focusId]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={labelledBy}
      onClose={() => router.push(closeHref, { scroll: false })}
      onClick={(event) => {
        const isBackdrop = event.target === dialogRef.current;
        if (isBackdrop) {
          dialogRef.current?.close();
        }
      }}
      className="deal-drawer overflow-y-auto overscroll-contain bg-page text-ink"
    >
      <div className="min-h-full">
        <button
          type="button"
          onClick={() => dialogRef.current?.close()}
          className="button sticky top-3 z-20 float-right mt-3 mr-3"
        >
          Close
        </button>
        {children}
      </div>
    </dialog>
  );
}
