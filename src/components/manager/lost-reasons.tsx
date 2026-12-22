import type { LostReasonCount } from "@/domain/pipeline";
import { LOST_REASON_LABELS } from "@/domain/stages";
import { Bar } from "./bar";

export function LostReasons({ reasons }: { reasons: LostReasonCount[] }) {
  if (reasons.length === 0) {
    return <p className="text-sm text-muted">No deals lost.</p>;
  }
  const highestCount = reasons[0].count;
  return (
    <ul className="grid gap-3 text-sm">
      {reasons.map(({ reason, count }) => (
        <li key={reason}>
          <p className="flex justify-between gap-3">
            <span className="font-semibold">{LOST_REASON_LABELS[reason]}</span>
            {count}
          </p>
          <Bar share={count / highestCount} />
        </li>
      ))}
    </ul>
  );
}
