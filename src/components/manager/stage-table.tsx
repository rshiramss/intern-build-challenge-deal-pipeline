import { PendingLink } from "@/components/pending-link";
import { formatCompactMoney } from "@/domain/format";
import type { StageSummary } from "@/domain/pipeline";
import { STAGE_LABELS, type Stage } from "@/domain/stages";
import { Bar } from "./bar";

interface StageTableProps {
  summaries: StageSummary[];
  selectedStage?: Stage;
  getStageHref: (stage: Stage) => string;
}

export function StageTable({ summaries, selectedStage, getStageHref }: StageTableProps) {
  const highestValue = Math.max(1, ...summaries.map(({ value }) => value));
  return (
    <table className="w-full text-left text-sm">
      <thead className="text-muted">
        <tr>
          <th scope="col" className="pb-2 font-medium">
            Stage
          </th>
          <th scope="col" className="pb-2 text-right font-medium">
            Deals
          </th>
          <th scope="col" className="pb-2 pl-3 font-medium sm:pl-6">
            Value
          </th>
          <th scope="col" className="pb-2 text-right font-medium">
            Avg days
          </th>
          <th scope="col" className="pb-2 pl-3 text-right font-medium">
            Stuck
          </th>
        </tr>
      </thead>
      <tbody className="divide-y divide-line">
        {summaries.map(({ stage, count, value, averageDays, stuckCount }) => (
          <tr key={stage} className={stage === selectedStage ? "bg-page" : undefined}>
            <th scope="row" className="font-semibold">
              <PendingLink
                href={getStageHref(stage)}
                aria-current={stage === selectedStage ? "true" : undefined}
                className="flex min-h-11 items-center text-action underline"
              >
                {STAGE_LABELS[stage]}
              </PendingLink>
            </th>
            <td className="text-right">{count}</td>
            <td className="w-2/5 pl-3 sm:pl-6">
              <span className="grid items-center gap-x-3 sm:grid-cols-[3.5rem_1fr]">
                {formatCompactMoney(value)}
                <Bar share={value / highestValue} />
              </span>
            </td>
            <td className="text-right">
              {averageDays === null ? "None yet" : averageDays.toFixed(1)}
            </td>
            <td className="pl-3 text-right">
              {stuckCount > 0 ? (
                <strong>
                  <span aria-hidden="true" className="text-risk">
                    ▲{" "}
                  </span>
                  {stuckCount}
                </strong>
              ) : (
                0
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
