import type { Metadata } from "next";
import { connection } from "next/server";
import { AppHeader } from "@/components/app-header";
import { DemoFooter } from "@/components/demo-footer";
import { DealDrawer } from "@/components/drawer/deal-drawer";
import { ConversionFunnel } from "@/components/manager/conversion-funnel";
import { DealTable } from "@/components/manager/deal-table";
import { KpiRow } from "@/components/manager/kpi-row";
import { LostReasons } from "@/components/manager/lost-reasons";
import { StageTable } from "@/components/manager/stage-table";
import { PendingLink } from "@/components/pending-link";
import { getDb } from "@/db/client";
import {
  getConversionFunnel,
  getLostReasonCounts,
  getPipelineTotals,
  getStageSummaries,
  needsAttention,
  sortByUrgency,
  withHealth,
  type StageSummary,
} from "@/domain/pipeline";
import { ACTIVE_STAGES, STAGE_LABELS } from "@/domain/stages";
import { findAgents, findDeals, findStageChanges } from "@/server/deal-queries";
import { buildHref, readOption, type SearchParams } from "../href";

export const metadata: Metadata = { title: "Pipeline health | Deal Pipeline" };

const PRIYA_ID = "priya";

export default async function ManagerPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  await connection();
  const params = await searchParams;
  const now = new Date();
  const db = await getDb();

  const people = await findAgents(db);
  const agents = people.filter(({ role }) => role === "agent");
  const agentNames = new Map(agents.map(({ id, name }) => [id, name]));
  const agentId = readOption(params, "agent", [...agentNames.keys()]);
  const selectedStage = readOption(params, "stage", ACTIVE_STAGES);

  const [dealRows, stageChanges] = await Promise.all([
    findDeals(db, agentId),
    findStageChanges(db, agentId),
  ]);
  const deals = sortByUrgency(withHealth(dealRows, now));
  const summaries = getStageSummaries(deals, stageChanges, now);
  const listedDeals = deals.filter((deal) =>
    selectedStage ? deal.stage === selectedStage : needsAttention(deal),
  );
  const openDeal = deals.find(({ id }) => id === params.deal);
  const hrefWith = (changes: Record<string, string | undefined>) =>
    buildHref("/manager", { agent: agentId, stage: selectedStage, ...changes });

  return (
    <>
      <AppHeader currentPath="/manager" />
      <main className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 sm:pt-8">
        <h1 className="max-w-3xl text-3xl leading-tight font-extrabold sm:text-4xl">
          {describeBottleneck(summaries)}
        </h1>
        <nav aria-label="View as agent" className="mt-5 flex flex-wrap gap-2">
          {[{ id: undefined, name: "Everyone" }, ...agents].map(({ id, name }) => (
            <PendingLink
              key={name}
              href={hrefWith({ agent: id })}
              aria-current={id === agentId ? "true" : undefined}
              className="button px-3 aria-[current]:border-ink aria-[current]:bg-ink aria-[current]:text-white"
            >
              {name}
            </PendingLink>
          ))}
        </nav>
        <KpiRow totals={getPipelineTotals(deals)} />

        <section className="panel mt-6">
          <h2 className="mb-3 text-xl font-bold">Pipeline by stage</h2>
          <StageTable
            summaries={summaries}
            selectedStage={selectedStage}
            getStageHref={(stage) =>
              hrefWith({ stage: stage === selectedStage ? undefined : stage })
            }
          />
        </section>

        <section className="panel mt-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-bold">
              {selectedStage
                ? `All deals in ${STAGE_LABELS[selectedStage]}`
                : "Stuck and slipped deals"}
            </h2>
            {selectedStage && (
              <PendingLink href={hrefWith({ stage: undefined })} className="button">
                Show all stuck deals
              </PendingLink>
            )}
          </div>
          {listedDeals.length > 0 ? (
            <DealTable
              deals={listedDeals}
              agentNames={agentNames}
              getDealHref={(dealId) => hrefWith({ deal: dealId })}
              now={now}
            />
          ) : (
            <p className="text-muted">No deals to show here.</p>
          )}
        </section>

        <div className="mt-4 grid items-start gap-4 lg:grid-cols-[3fr_2fr]">
          <section className="panel">
            <h2 className="mb-3 text-xl font-bold">How far deals get</h2>
            <ConversionFunnel steps={getConversionFunnel(stageChanges)} />
          </section>
          <section className="panel">
            <h2 className="mb-3 text-xl font-bold">Why deals died</h2>
            <LostReasons reasons={getLostReasonCounts(deals)} />
          </section>
        </div>
      </main>
      <DemoFooter />
      {openDeal && (
        <DealDrawer
          deal={openDeal}
          viewerId={PRIYA_ID}
          agentName={agentNames.get(openDeal.agentId) ?? "Unassigned"}
          closeHref={hrefWith({})}
          now={now}
        />
      )}
    </>
  );
}

/** Names the stages with the most stuck deals, which is Priya's first question. */
function describeBottleneck(summaries: StageSummary[]): string {
  const stuckTotal = summaries.reduce((total, { stuckCount }) => total + stuckCount, 0);
  if (stuckTotal === 0) {
    return "Nothing is stuck. Every active deal is on track.";
  }
  const highestStuck = Math.max(...summaries.map(({ stuckCount }) => stuckCount));
  const worstStages = summaries
    .filter(({ stuckCount }) => stuckCount === highestStuck)
    .map(({ stage }) => STAGE_LABELS[stage]);
  const subject = stuckTotal === 1 ? "1 deal needs" : `${stuckTotal} deals need`;
  return `${subject} attention, most of all in ${new Intl.ListFormat("en").format(worstStages)}.`;
}
