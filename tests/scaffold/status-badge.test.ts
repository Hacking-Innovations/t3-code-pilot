import { describe, expect, it } from "vitest";
import { statusBadgeLabel } from "@/components/brand/status-badge";

describe("StatusBadge labels", () => {
  it("uses a word for every kind", () => {
    expect(statusBadgeLabel({ kind: "available" })).toBe("Available");
    expect(statusBadgeLabel({ kind: "checked_out" })).toBe("Checked out");
    expect(statusBadgeLabel({ kind: "with_you" })).toBe("With you");
    expect(statusBadgeLabel({ kind: "overdue", days: 3 })).toBe("Overdue · 3 days");
    expect(statusBadgeLabel({ kind: "overdue", days: 1 })).toBe("Overdue · 1 day");
    expect(statusBadgeLabel({ kind: "due_today" })).toBe("Due today");
    expect(statusBadgeLabel({ kind: "due_tomorrow" })).toBe("Due tomorrow");
    expect(statusBadgeLabel({ kind: "retired" })).toBe("Retired");
    expect(statusBadgeLabel({ kind: "out_with", name: "Sam K." })).toBe("Out with Sam K.");
  });
});
