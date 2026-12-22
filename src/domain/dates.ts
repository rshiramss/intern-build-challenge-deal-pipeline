/** Calendar date as `YYYY-MM-DD`. Deadlines are days, not instants. */
export type IsoDate = string;

/**
 * "Today" is Daniel's today, not the server's. Hosts run in UTC, where the date
 * flips at 6pm in Texas and would mark follow-ups overdue the evening before.
 */
export const BUSINESS_TIME_ZONE = "America/Chicago";

const MS_PER_DAY = 86_400_000;

// The en-CA locale formats dates as YYYY-MM-DD.
const businessDateFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: BUSINESS_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function toBusinessDate(instant: Date): IsoDate {
  return businessDateFormat.format(instant);
}

export function addDays(date: IsoDate, days: number): IsoDate {
  return new Date(Date.parse(date) + days * MS_PER_DAY).toISOString().slice(0, 10);
}

/** Whole calendar days from `start` to `end`; negative when `end` is earlier. */
export function daysBetween(start: IsoDate, end: IsoDate): number {
  return Math.round((Date.parse(end) - Date.parse(start)) / MS_PER_DAY);
}

export function daysSince(instant: Date, now: Date): number {
  return daysBetween(toBusinessDate(instant), toBusinessDate(now));
}
