import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { dueState, outSinceLabel } from "@/components/crew/logic";
import { MyToolCard } from "@/components/crew/my-tool-card";
import { checkout, TODAY } from "./fixtures";

vi.mock("next/link", () => ({
  default: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a>,
}));

describe("dueState", () => {
  it("is overdue with the number of days late", () => {
    expect(dueState("2026-11-27", TODAY)).toEqual({ kind: "overdue", days: 3 });
  });
  it("handles today, tomorrow and later days", () => {
    expect(dueState(TODAY, TODAY)).toEqual({ kind: "due_today" });
    expect(dueState("2026-12-01", TODAY)).toEqual({ kind: "due_tomorrow" });
    expect(dueState("2026-12-02", TODAY)).toEqual({ kind: "due_on", label: "Due Dec 2" });
  });
});

describe("MyToolCard", () => {
  it("overdue variant: Overdue Badge, red 'Was due' line", () => {
    const html = renderToStaticMarkup(<MyToolCard checkout={checkout()} today={TODAY} />);
    expect(html).toContain('data-overdue="true"');
    expect(html).toContain('data-kind="overdue"');
    expect(html).toContain("Overdue · 3 days");
    expect(html).toContain("Was due Fri Nov 27");
    expect(html).toContain("border-destructive");
  });

  it("on-time card: Due Badge and 'Due back' line, no Overdue", () => {
    const html = renderToStaticMarkup(
      <MyToolCard
        checkout={checkout({ toolCode: "IW-12", toolName: "Impact wrench", dueOn: "2026-12-02" })}
        today={TODAY}
      />,
    );
    expect(html).not.toContain("Overdue");
    expect(html).not.toContain("data-overdue");
    expect(html).toContain("Due Dec 2");
    expect(html).toContain("Due back Wed Dec 2");
  });

  it("shows name, code and due date", () => {
    const html = renderToStaticMarkup(<MyToolCard checkout={checkout()} today={TODAY} />);
    expect(html).toContain("CD-07");
    expect(html).toContain("Cordless drill");
  });
});

describe("NothingOut", () => {
  it("is a short empty state with a way to Find", async () => {
    const { NothingOut } = await import("@/components/crew/nothing-out");
    const html = renderToStaticMarkup(<NothingOut />);
    expect(html).toContain("Nothing checked out");
    expect(html).toContain('href="/find"');
  });
});

describe("outSinceLabel", () => {
  it("says today for a checkout made today in the yard", () => {
    // 2026-11-30 18:00 UTC = 11:00 AM in Denver.
    expect(outSinceLabel("2026-11-30T18:00:00.000Z", TODAY)).toBe("today");
    // 2026-12-01 03:00 UTC is still Nov 30 in Denver.
    expect(outSinceLabel("2026-12-01T03:00:00.000Z", TODAY)).toBe("today");
    expect(outSinceLabel("2026-11-20T18:00:00.000Z", TODAY)).toBe("Fri Nov 20");
  });
});
