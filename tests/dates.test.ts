import { describe, expect, it } from "vitest";
import { isValidCalendarDate } from "@/lib/dates";

describe("isValidCalendarDate", () => {
  it("accepts real dates (incl. leap day and datetimes)", () => {
    expect(isValidCalendarDate("2026-02-28")).toBe(true);
    expect(isValidCalendarDate("2024-02-29")).toBe(true); // leap year
    expect(isValidCalendarDate("2026-12-14T17:00")).toBe(true);
    expect(isValidCalendarDate("2026-12-14T17:00:00.000Z")).toBe(true);
  });

  it("rejects impossible calendar dates JS would roll over", () => {
    expect(isValidCalendarDate("2026-02-31")).toBe(false);
    expect(isValidCalendarDate("2026-02-29")).toBe(false); // 2026 not a leap year
    expect(isValidCalendarDate("2026-04-31")).toBe(false);
    expect(isValidCalendarDate("2026-13-01")).toBe(false);
    expect(isValidCalendarDate("2026-00-10")).toBe(false);
    expect(isValidCalendarDate("2026-01-00")).toBe(false);
  });

  it("rejects malformed strings", () => {
    expect(isValidCalendarDate("14/12/2026")).toBe(false);
    expect(isValidCalendarDate("2026-2-3")).toBe(false);
    expect(isValidCalendarDate("")).toBe(false);
  });
});
