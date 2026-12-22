import { connection } from "next/server";
import { AppHeader } from "@/components/app-header";
import { DealCard } from "@/components/deal-card";
import { DemoFooter } from "@/components/demo-footer";
import { DealDrawer } from "@/components/drawer/deal-drawer";
import { PendingLink } from "@/components/pending-link";
import { StageBoard } from "@/components/stage-board";
import { getDb } from "@/db/client";
import type { DealRow } from "@/db/schema";
import {
  ATTENTION_FILTERS,
  matchesFilter,
  needsAttention,
  sortByUrgency,
  withHealth,
  type AttentionFilter,
  type WithHealth,
} from "@/domain/pipeline";
import { isActiveStage } from "@/domain/stages";
import { findDeals } from "@/server/deal-queries";
import { buildHref, readOption, type SearchParams } from "./href";

const DANIEL_ID = "daniel";
const VIEWS = ["queue", "board"] as const;

const FILTER_LABELS: Record<AttentionFilter, string> = {
  overdue: "Overdue",
  stale: "Stale or no next step",
  soon: "Due today or soon",
  all: "All active",
};

export default async function DanielPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  await connection();
  const params = await searchParams;
  const now = new Date();
  const deals = sortByUrgency(withHealth(await findDeals(await getDb(), DANIEL_ID), now));

  const view = readOption(params, "view", VIEWS) ?? "queue";
  const filter = readOption(params, "filter", ATTENTION_FILTERS);
  const openDeal = deals.find(({ id }) => id === params.deal);
  const hrefWith = (changes: Record<string, string | undefined>) =>
    buildHref("/", { view: view === "queue" ? undefined : view, filter, ...changes });

  const renderCard = (deal: WithHealth<DealRow>) => (
    <DealCard
      deal={deal}
      href={hrefWith({ deal: deal.id })}
      logHref={hrefWith({ deal: deal.id, focus: "log" })}
    />
  );
  const filteredDeals = filter ? deals.filter((deal) => matchesFilter(deal, filter)) : deals;
  const queue = filter ? filteredDeals : deals.filter(needsAttention);

  return (
    <>
      <AppHeader currentPath="/" />
      <main className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 sm:pt-8">
        <BriefHeadline deals={deals} />
        <nav aria-label="Filter deals" className="mt-5 grid grid-cols-2 gap-2 sm:flex">
          {ATTENTION_FILTERS.map((option) => (
            <PendingLink
              key={option}
              href={hrefWith({ filter: option === filter ? undefined : option })}
              aria-current={option === filter ? "true" : undefined}
              className="button px-3 text-center aria-[current]:border-ink aria-[current]:bg-ink aria-[current]:text-white"
            >
              {FILTER_LABELS[option]} ({deals.filter((deal) => matchesFilter(deal, option)).length})
            </PendingLink>
          ))}
        </nav>

        <div className="mt-8 mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-bold">
            {view === "board"
              ? "Deals by stage"
              : filter
                ? FILTER_LABELS[filter]
                : "Needs attention"}
          </h2>
          <nav aria-label="Change layout" className="flex gap-2">
            {VIEWS.map((option) => (
              <PendingLink
                key={option}
                href={hrefWith({ view: option === "queue" ? undefined : option })}
                aria-current={option === view ? "true" : undefined}
                className="button px-3 aria-[current]:border-ink aria-[current]:bg-ink aria-[current]:text-white"
              >
                {option === "queue" ? "Queue" : "Stage board"}
              </PendingLink>
            ))}
          </nav>
        </div>

        {view === "board" ? (
          <StageBoard deals={filteredDeals} renderCard={renderCard} />
        ) : queue.length > 0 ? (
          <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {queue.map((deal) => (
              <li key={deal.id}>{renderCard(deal)}</li>
            ))}
          </ol>
        ) : (
          <p className="panel">
            Nothing here needs you right now. Open the stage board to see every deal.
          </p>
        )}
      </main>
      <DemoFooter />
      {openDeal && (
        <DealDrawer
          deal={openDeal}
          viewerId={DANIEL_ID}
          agentName="Daniel"
          closeHref={hrefWith({})}
          isLogFocused={params.focus === "log"}
          now={now}
        />
      )}
    </>
  );
}

function BriefHeadline({ deals }: { deals: WithHealth<DealRow>[] }) {
  const overdueCount = deals.filter(({ health }) => health.status === "OVERDUE").length;
  const atRiskCount = deals.filter(({ health }) => health.status === "AT_RISK").length;
  const onTrackCount = deals.filter(({ health }) => health.status === "ON_TRACK").length;
  const activeCount = deals.filter(({ stage }) => isActiveStage(stage)).length;
  return (
    <>
      <h1 className="max-w-3xl text-3xl leading-tight font-extrabold sm:text-4xl">
        {overdueCount > 0
          ? `Daniel, ${countDeals(overdueCount)} overdue and ${atRiskCount} at risk.`
          : `Daniel, nothing is overdue and ${countDeals(atRiskCount)} at risk.`}
      </h1>
      <p className="mt-2 text-muted">
        {onTrackCount} of {activeCount} active deals are on track. Start at the top of the list.
      </p>
    </>
  );
}

function countDeals(count: number): string {
  return count === 1 ? "1 deal is" : `${count} deals are`;
}
