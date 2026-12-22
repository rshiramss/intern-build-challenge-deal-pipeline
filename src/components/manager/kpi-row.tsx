import { formatCompactMoney } from "@/domain/format";
import type { PipelineTotals } from "@/domain/pipeline";

export function KpiRow({ totals }: { totals: PipelineTotals }) {
  const kpis = [
    { label: "Active deals", value: totals.activeCount },
    { label: "Pipeline value", value: formatCompactMoney(totals.activeValue) },
    { label: "Projected spread", value: formatCompactMoney(totals.projectedSpread) },
    {
      label: "At risk or overdue",
      value: totals.attentionCount,
      detail: `${totals.overdueCount} overdue`,
    },
    {
      label: "Closed won",
      value: totals.closedCount,
      detail: `${formatCompactMoney(totals.closedSpread)} spread`,
    },
    { label: "Dead", value: totals.deadCount },
  ];
  return (
    <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-5 border-y-2 border-ink py-5 sm:grid-cols-3 lg:grid-cols-6">
      {kpis.map(({ label, value, detail }) => (
        <div key={label}>
          <dt className="text-sm text-muted">{label}</dt>
          <dd className="text-2xl font-bold">{value}</dd>
          {detail && <dd className="text-sm">{detail}</dd>}
        </div>
      ))}
    </dl>
  );
}
