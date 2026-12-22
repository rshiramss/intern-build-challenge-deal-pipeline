import type { DealHealth, HealthStatus } from "@/domain/health";

const APPEARANCE: Record<HealthStatus, { label: string; icon: string; className: string }> = {
  OVERDUE: { label: "Overdue", icon: "!", className: "bg-overdue text-white" },
  AT_RISK: { label: "At risk", icon: "▲", className: "bg-risk-soft text-risk" },
  ON_TRACK: { label: "On track", icon: "✓", className: "bg-ok-soft text-ok" },
  HEALTHY: { label: "Finished", icon: "■", className: "bg-page text-muted" },
};

/** Status plus the exact reason, so nobody has to guess why a deal is flagged. */
export function HealthTag({ health, className = "" }: { health: DealHealth; className?: string }) {
  const { label, icon, className: colors } = APPEARANCE[health.status];
  const [topReason, ...otherReasons] = health.reasons;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold ${colors} ${className}`}
    >
      <span aria-hidden="true">{icon}</span>
      {topReason ? (
        <>
          <span className="sr-only">{label}:</span>
          {topReason.label}
          {otherReasons.length > 0 && (
            <span
              className="font-medium"
              title={otherReasons.map((reason) => reason.label).join(", ")}
            >
              +{otherReasons.length} more
            </span>
          )}
        </>
      ) : (
        label
      )}
    </span>
  );
}
