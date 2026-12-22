import { HealthTag } from "@/components/health-tag";
import { PendingLink } from "@/components/pending-link";
import type { DealRow } from "@/db/schema";
import { daysSince } from "@/domain/dates";
import { formatDate } from "@/domain/format";
import type { WithHealth } from "@/domain/pipeline";
import { STAGE_LABELS } from "@/domain/stages";

interface DealTableProps {
  deals: WithHealth<DealRow>[];
  agentNames: Map<string, string>;
  getDealHref: (dealId: string) => string;
  now: Date;
}

const COLUMNS = ["Deal", "Issue", "Agent", "Stage", "Days in stage", "Next step", "Owner"];

/** A table on desktop. On phones each row stacks into a card with inline labels. */
export function DealTable({ deals, agentNames, getDealHref, now }: DealTableProps) {
  return (
    <table className="block w-full text-left text-sm lg:table">
      <thead className="sr-only text-muted lg:not-sr-only lg:table-header-group">
        <tr>
          {COLUMNS.map((column) => (
            <th key={column} scope="col" className="pr-4 pb-2 font-medium">
              {column}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="block divide-y divide-line lg:table-row-group">
        {deals.map((deal) => (
          <tr key={deal.id} className="grid grid-cols-2 gap-x-4 gap-y-1 py-3 lg:table-row">
            <th scope="row" className="col-span-2 font-semibold lg:pr-4">
              <PendingLink
                href={getDealHref(deal.id)}
                className="inline-flex min-h-11 items-center text-action underline"
              >
                {deal.address}
              </PendingLink>
            </th>
            <td className="col-span-2 mb-1 lg:pr-4">
              <HealthTag health={deal.health} className="rounded-md" />
            </td>
            <Cell label="Agent">{agentNames.get(deal.agentId)}</Cell>
            <Cell label="Stage">{STAGE_LABELS[deal.stage]}</Cell>
            <Cell label="Days in stage">{daysSince(deal.stageEnteredAt, now)}</Cell>
            <Cell label="Next step">
              {deal.nextStepText && deal.nextStepDueAt
                ? `${deal.nextStepText}, ${formatDate(deal.nextStepDueAt)}`
                : "Not set"}
            </Cell>
            <Cell label="Owner">{deal.nextStepOwner ?? "Nobody"}</Cell>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Cell({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <td className="lg:pr-4">
      <span aria-hidden="true" className="text-muted lg:hidden">
        {label}:{" "}
      </span>
      {children}
    </td>
  );
}
