import { describe, expect, test } from "vitest";
import { addDays, daysBetween, daysSince, toBusinessDate } from "@/domain/dates";

describe("business dates", () => {
  test("uses the Texas date when UTC has already rolled over", () => {
    expect(toBusinessDate(new Date("2026-03-11T03:00:00Z"))).toBe("2026-03-10");
  });

  test("adds days across month ends and daylight saving changes", () => {
    expect(addDays("2026-02-27", 3)).toBe("2026-03-02");
    expect(addDays("2026-03-07", 2)).toBe("2026-03-09");
    expect(addDays("2026-03-02", -5)).toBe("2026-02-25");
  });

  test("counts days between dates in both directions", () => {
    expect(daysBetween("2026-03-07", "2026-03-10")).toBe(3);
    expect(daysBetween("2026-03-10", "2026-03-07")).toBe(-3);
  });

  test("counts calendar days, not 24-hour blocks", () => {
    const lateLastNight = new Date("2026-03-10T04:30:00Z");
    const earlyThisMorning = new Date("2026-03-10T13:00:00Z");
    expect(daysSince(lateLastNight, earlyThisMorning)).toBe(1);
  });
});
