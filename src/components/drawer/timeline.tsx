import type { DealEventRow } from "@/db/schema";
import { BUSINESS_TIME_ZONE } from "@/domain/dates";
import { STAGE_LABELS } from "@/domain/stages";
import { EVENT_LABELS } from "./event-labels";

const eventTime = new Intl.DateTimeFormat("en-US", {
  timeZone: BUSINESS_TIME_ZONE,
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

export function Timeline({ events }: { events: DealEventRow[] }) {
  return (
    <ol className="ml-1.5 border-l-2 border-line">
      {events.map((event) => {
        const isStageChange = event.toStage !== null;
        return (
          <li key={event.id} className="relative pb-4 pl-5 last:pb-0">
            <span
              aria-hidden="true"
              className={`absolute top-1.5 -left-[7px] size-3 rounded-full border-2 ${
                isStageChange ? "border-ink bg-ink" : "border-field bg-surface"
              }`}
            />
            <p className="font-semibold">
              {event.toStage ? describeStageChange(event) : EVENT_LABELS[event.eventType]}
            </p>
            <p className="break-words whitespace-pre-line">{event.body}</p>
            <p className="text-sm text-muted">
              {event.actorName},{" "}
              <time dateTime={event.createdAt.toISOString()}>
                {eventTime.format(event.createdAt)}
              </time>
            </p>
          </li>
        );
      })}
    </ol>
  );
}

function describeStageChange({ fromStage, toStage }: DealEventRow): string {
  const target = STAGE_LABELS[toStage!];
  return fromStage ? `${STAGE_LABELS[fromStage]} to ${target}` : `New ${target.toLowerCase()}`;
}
