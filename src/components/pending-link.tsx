"use client";

import Link, { useLinkStatus } from "next/link";
import type { ComponentProps, ReactNode } from "react";

/** A link that dims while its page loads, so a tap on slow mobile data registers. */
export function PendingLink({ children, ...props }: ComponentProps<typeof Link>) {
  return (
    <Link scroll={false} prefetch={false} {...props}>
      <PendingDim>{children}</PendingDim>
    </Link>
  );
}

function PendingDim({ children }: { children: ReactNode }) {
  const { pending } = useLinkStatus();
  return <span className={pending ? "opacity-50" : undefined}>{children}</span>;
}
