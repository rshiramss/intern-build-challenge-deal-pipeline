import type { FunnelStep } from "@/domain/pipeline";
import { STAGE_LABELS } from "@/domain/stages";
import { Bar } from "./bar";

export function ConversionFunnel({ steps }: { steps: FunnelStep[] }) {
  const startCount = Math.max(1, steps[0].reachedCount);
  return (
    <ol className="grid gap-3 text-sm">
      {steps.map(({ stage, reachedCount, conversionRate }) => (
        <li key={stage}>
          <p className="flex justify-between gap-3">
            <span className="font-semibold">{STAGE_LABELS[stage]}</span>
            <span>
              {reachedCount} {reachedCount === 1 ? "deal" : "deals"}
              {conversionRate !== null && (
                <span className="text-muted">, {Math.round(conversionRate * 100)}% of prior</span>
              )}
            </span>
          </p>
          <Bar share={reachedCount / startCount} />
        </li>
      ))}
    </ol>
  );
}
