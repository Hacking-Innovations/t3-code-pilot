import { describe, expect, it } from "vitest";
import { daysLate, daysUntilDue, formatDateTime, formatDay, isOverdue, yardToday } from "@/lib/dates";

describe("lib/dates (America/Denver)", () => {
  it("computes today in the yard, not UTC", () => {
    // 2026-12-02 05:30 UTC is still Dec 1 in Denver (UTC-7).
    expect(yardToday(new Date("2026-12-02T05:30:00Z"))).toBe("2026-12-01");
    expect(yardToday(new Date("2026-12-02T07:30:00Z"))).toBe("2026-12-02");
  });

  it("counts days late and due", () => {
    expect(daysLate("2026-11-27", "2026-11-30")).toBe(3);
    expect(daysLate("2026-12-02", "2026-11-30")).toBe(0);
    expect(isOverdue("2026-11-29", "2026-11-30")).toBe(true);
    expect(isOverdue("2026-11-30", "2026-11-30")).toBe(false);
    expect(daysUntilDue("2026-12-01", "2026-11-30")).toBe(1);
  });

  it("formats like the frames", () => {
    expect(formatDay("2026-12-02")).toBe("Wed Dec 2");
    expect(formatDay("2026-11-30")).toBe("Mon Nov 30");
    expect(formatDateTime("2026-11-23T23:40:00Z")).toBe("Mon Nov 23 · 4:40 PM");
  });
});
