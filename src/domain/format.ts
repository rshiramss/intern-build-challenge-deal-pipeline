import type { IsoDate } from "./dates";

const fullCurrency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});
const compactCurrency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  notation: "compact",
  minimumFractionDigits: 0,
  maximumFractionDigits: 1,
});
// Calendar dates parse as UTC midnight, so they must be printed in UTC too.
const calendarDate = new Intl.DateTimeFormat("en-US", {
  timeZone: "UTC",
  weekday: "short",
  month: "short",
  day: "numeric",
});

export function formatMoney(amount: number): string {
  return fullCurrency.format(amount);
}

/** `$156K`, `$4.2M`: for scanning, not for contracts. */
export function formatCompactMoney(amount: number): string {
  return compactCurrency.format(amount);
}

export function formatDate(date: IsoDate): string {
  return calendarDate.format(new Date(date));
}
