import type { DealRow } from "@/db/schema";
import { formatCompactMoney, formatDate } from "@/domain/format";
import { getDealValue, getSpread } from "@/domain/money";
import type { WithHealth } from "@/domain/pipeline";
import { LOST_REASON_LABELS, STAGE_LABELS } from "@/domain/stages";
import { HealthTag } from "./health-tag";
import { PendingLink } from "./pending-link";

interface DealCardProps {
  deal: WithHealth<DealRow>;
  href: string;
  logHref: string;
}

/** The health tag hangs from the card's top edge, like a rider on a yard sign. */
export function DealCard({ deal, href, logHref }: DealCardProps) {
  const spread = deal.stage === "DEAD" ? null : getSpread(deal);
  return (
    <article className="relative flex h-full flex-col rounded-lg bg-surface px-4 pb-3 hover:shadow-[0_2px_0_var(--color-ink)]">
      <HealthTag health={deal.health} className="self-start rounded-b-md" />
      <h3 className="mt-2.5 leading-snug font-bold">
        {/* The stretched link makes the whole card one tap target. */}
        <PendingLink href={href} className="after:absolute after:inset-0 after:rounded-lg">
          {deal.address}
        </PendingLink>
      </h3>
      <p className="text-sm text-muted">
        {deal.city}, {deal.state}
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        <span className="rounded border border-line px-1.5 text-xs leading-5 font-semibold">
          {STAGE_LABELS[deal.stage]}
        </span>
        <span className="font-bold">{formatCompactMoney(getDealValue(deal))}</span>
        {spread !== null && (
          <span className="text-muted">{formatCompactMoney(spread)} est. spread</span>
        )}
      </div>
      <div className="mt-auto flex min-h-11 items-center justify-between gap-2 pt-1 text-sm">
        <CardFooterText deal={deal} />
        <PendingLink
          href={logHref}
          aria-label={`Log activity on ${deal.address}`}
          className="button relative z-10 min-h-11 shrink-0 px-3 sm:min-h-9"
        >
          + Log
        </PendingLink>
      </div>
    </article>
  );
}

function CardFooterText({ deal }: { deal: DealRow }) {
  if (deal.lostReason) {
    return <p>{LOST_REASON_LABELS[deal.lostReason]}</p>;
  }
  if (deal.closedAt) {
    return <p>Closed {formatDate(deal.closedAt)}</p>;
  }
  if (!deal.nextStepText || !deal.nextStepDueAt) {
    return <p>Set a next step</p>;
  }
  return (
    <p className="leading-tight">
      <span className="font-semibold">{deal.nextStepText}</span>
      <span className="block text-muted">{formatDate(deal.nextStepDueAt)}</span>
    </p>
  );
}
