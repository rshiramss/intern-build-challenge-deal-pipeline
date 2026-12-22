import type { ReactNode } from "react";
import type { DealRow } from "@/db/schema";
import { formatCompactMoney } from "@/domain/format";
import { getDealValue } from "@/domain/money";
import type { WithHealth } from "@/domain/pipeline";
import { ACTIVE_STAGES, STAGE_LABELS, STAGES, type Stage } from "@/domain/stages";

interface StageBoardProps {
  deals: WithHealth<DealRow>[];
  renderCard: (deal: WithHealth<DealRow>) => ReactNode;
}

/** Columns side by side on desktop; a swipeable strip with jump links on phones. */
export function StageBoard({ deals, renderCard }: StageBoardProps) {
  const columns = STAGES.map((stage) => ({
    stage,
    deals: deals.filter((deal) => deal.stage === stage),
  }));
  const activeColumns = columns.filter(({ stage }) => isOnBoard(stage));
  const finishedColumns = columns.filter(({ stage }) => !isOnBoard(stage));

  return (
    <>
      <nav aria-label="Jump to stage" className="mb-3 flex gap-2 overflow-x-auto lg:hidden">
        {columns.map(({ stage, deals: stageDeals }) => (
          <a key={stage} href={`#stage-${stage}`} className="button shrink-0 px-3">
            {STAGE_LABELS[stage]} {stageDeals.length}
          </a>
        ))}
      </nav>
      <div className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-3 lg:mx-0 lg:grid lg:grid-cols-5 lg:overflow-visible lg:px-0">
        {activeColumns.map((column) => (
          <section
            key={column.stage}
            id={`stage-${column.stage}`}
            aria-label={STAGE_LABELS[column.stage]}
            className="w-[84vw] max-w-sm shrink-0 snap-start sm:w-72 lg:w-auto"
          >
            <ColumnHeading {...column} />
            <CardList deals={column.deals} renderCard={renderCard} className="grid gap-3" />
          </section>
        ))}
      </div>
      {finishedColumns.map((column) => (
        <section
          key={column.stage}
          id={`stage-${column.stage}`}
          aria-label={STAGE_LABELS[column.stage]}
          className="mt-8"
        >
          <ColumnHeading {...column} />
          <CardList
            deals={column.deals}
            renderCard={renderCard}
            className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
          />
        </section>
      ))}
    </>
  );
}

function isOnBoard(stage: Stage): boolean {
  return (ACTIVE_STAGES as readonly Stage[]).includes(stage);
}

function ColumnHeading({ stage, deals }: { stage: Stage; deals: DealRow[] }) {
  const value = deals.reduce((total, deal) => total + getDealValue(deal), 0);
  return (
    <h2 className="mb-2 flex items-baseline justify-between gap-2 font-bold">
      <span>
        {STAGE_LABELS[stage]} <span className="font-medium text-muted">{deals.length}</span>
      </span>
      {stage !== "DEAD" && (
        <span className="text-sm font-medium text-muted [font-stretch:100%]">
          {formatCompactMoney(value)}
        </span>
      )}
    </h2>
  );
}

interface CardListProps {
  deals: WithHealth<DealRow>[];
  renderCard: StageBoardProps["renderCard"];
  className: string;
}

function CardList({ deals, renderCard, className }: CardListProps) {
  if (deals.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-field p-4 text-sm text-muted">
        No deals here
      </p>
    );
  }
  return (
    <ul className={className}>
      {deals.map((deal) => (
        <li key={deal.id}>{renderCard(deal)}</li>
      ))}
    </ul>
  );
}
