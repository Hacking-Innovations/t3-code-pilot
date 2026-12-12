import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { checkoutButtonState, dueInLabel, isPastDay } from "@/components/crew/logic";
import { TODAY, TOOLS } from "./fixtures";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
vi.mock("@/lib/actions/checkout", () => ({ checkoutTool: vi.fn() }));

const { CheckoutPanel } = await import("@/components/crew/checkout-sheet");
const { CantCheckoutPanel } = await import("@/components/crew/cant-checkout-sheet");

const iw12 = TOOLS.find((t) => t.code === "IW-12")!;
const noop = () => {};
/** The HTML disabled attribute (class names also contain "disabled:"). */
const DISABLED = /\sdisabled=""/;

function render(props: Partial<React.ComponentProps<typeof CheckoutPanel>> = {}) {
  return renderToStaticMarkup(
    <CheckoutPanel
      tool={iw12}
      today={TODAY}
      dueOn={null}
      onPick={noop}
      pending={false}
      online
      failure={null}
      onSubmit={noop}
      onFindAnother={noop}
      {...props}
    />,
  );
}

/** The main action button's opening tag. */
function mainButton(html: string): string {
  const i = html.search(/Check out( IW-12)?<\/button>|Checking out…<\/button>|Try again<\/button>/);
  const start = html.lastIndexOf("<button", i);
  return html.slice(start, html.indexOf(">", start) + 1);
}

describe("checkout button state", () => {
  it("is disabled until a date is picked", () => {
    expect(checkoutButtonState({ dueOn: null, toolCode: "IW-12", pending: false, online: true, failed: false }))
      .toEqual({ disabled: true, label: "Check out" });
    expect(
      checkoutButtonState({ dueOn: "2026-12-02", toolCode: "IW-12", pending: false, online: true, failed: false }),
    ).toEqual({ disabled: false, label: "Check out IW-12" });
  });

  it("is disabled while saving and while offline", () => {
    expect(
      checkoutButtonState({ dueOn: "2026-12-02", toolCode: "IW-12", pending: true, online: true, failed: false }),
    ).toEqual({ disabled: true, label: "Checking out…" });
    expect(
      checkoutButtonState({ dueOn: "2026-12-02", toolCode: "IW-12", pending: false, online: false, failed: false })
        .disabled,
    ).toBe(true);
  });

  it("offers Try again after a failure", () => {
    expect(
      checkoutButtonState({ dueOn: "2026-12-02", toolCode: "IW-12", pending: false, online: true, failed: true }),
    ).toEqual({ disabled: false, label: "Try again" });
  });

  it("treats days before today as past", () => {
    expect(isPastDay("2026-11-29", TODAY)).toBe(true);
    expect(isPastDay(TODAY, TODAY)).toBe(false);
    expect(isPastDay("2026-12-02", TODAY)).toBe(false);
  });

  it("labels the picked due day", () => {
    expect(dueInLabel("2026-12-02", TODAY)).toBe("2 days");
    expect(dueInLabel("2026-12-01", TODAY)).toBe("tomorrow");
    expect(dueInLabel(TODAY, TODAY)).toBe("today");
  });
});

describe("CheckoutPanel", () => {
  it("renders the button disabled with the hint before a date is picked", () => {
    const html = render();
    expect(mainButton(html)).toMatch(DISABLED);
    expect(html).toContain("Pick a return date to continue.");
    expect(html).toContain("Required. Pick a day on or after today.");
  });

  it("disables every day before today in the calendar, and not today", () => {
    const html = render();
    // Nov 29 2026 is before TODAY (Nov 30): its day button is disabled.
    const day = (n: number) => {
      const re = new RegExp(`<button[^>]*data-day="[^"]*"[^>]*>${n}</button>`, "g");
      return html.match(re)?.[0] ?? "";
    };
    expect(day(29)).toMatch(DISABLED);
    expect(day(1)).toMatch(DISABLED);
    expect(day(30)).not.toMatch(DISABLED);
  });

  it("enables the button and names the tool once a date is picked", () => {
    const html = render({ dueOn: "2026-12-02" });
    const button = mainButton(html);
    expect(button).not.toMatch(DISABLED);
    expect(button).toContain('data-variant="success"');
    expect(button).toContain("h-target-lg");
    expect(button).toContain("w-full");
    expect(html).toContain("Check out IW-12");
    expect(html).toContain("Wed Dec 2");
    expect(html).toContain("2 days");
  });

  it("renders Lane D's CheckoutResultAlert on failure and offers Try again", () => {
    const html = render({ dueOn: "2026-12-02", failure: { ok: false, code: "UNKNOWN" } });
    expect(html).toContain('data-code="UNKNOWN"');
    expect(html).toContain("Try again");
  });

  it("flips to Find another tool when the refreshed status says the tool is out", () => {
    const html = render({
      tool: { ...iw12, status: "checked_out" },
      dueOn: "2026-12-02",
      failure: { ok: false, code: "ALREADY_CHECKED_OUT" },
    });
    expect(html).toContain("Find another tool");
    expect(html).toContain("Checked out");
    expect(html).not.toContain('data-slot="calendar"');
  });
});

describe("CheckoutPanel joined with Lane D's alert", () => {
  const count = (html: string, re: RegExp) => html.match(re)?.length ?? 0;
  const BADGE = /data-slot="(status-)?badge"/g;
  const FIND_ANOTHER = /Find another tool<\/button>/g;

  it.each([
    ["ALREADY_CHECKED_OUT", "available"],
    ["ALREADY_CHECKED_OUT", "checked_out"],
    ["TOOL_RETIRED", "available"],
    ["TOOL_RETIRED", "checked_out"],
  ] as const)("%s (tool status %s): exactly one Find another tool, no picker, no Check out", (code, status) => {
    const html = render({ tool: { ...iw12, status }, dueOn: "2026-12-02", failure: { ok: false, code } });
    expect(count(html, FIND_ANOTHER)).toBe(1);
    expect(html).not.toContain('data-slot="calendar"');
    expect(html).not.toMatch(/Check out IW-12|Try again/);
    expect(html).toContain("IW-12"); // toolCode reaches the alert copy
  });

  it("ALREADY_YOURS is not a failure: Go to My tools, no Try again, no Find another tool", () => {
    const html = render({ dueOn: "2026-12-02", failure: { ok: false, code: "ALREADY_YOURS" } });
    expect(html).toContain("Go to My tools");
    expect(html).toMatch(/<a[^>]*href="\/my-tools"/);
    expect(html).not.toContain("Try again");
    expect(html).not.toContain("Find another tool");
    expect(html).not.toContain('data-slot="calendar"');
  });

  it.each([
    [null, "available"],
    ["UNKNOWN", "available"],
    ["ALREADY_CHECKED_OUT", "checked_out"],
    ["TOOL_RETIRED", "retired"],
    ["ALREADY_YOURS", "with_you"],
  ] as const)("failure %s: one status Badge, in the header, showing %s", (code, kind) => {
    const html = render({ dueOn: "2026-12-02", failure: code ? { ok: false, code } : null });
    expect(count(html, BADGE)).toBe(1);
    expect(html).toContain(`data-kind="${kind}"`);
    // It sits in the header (ToolHeading), not in the alert below it.
    const heading = html.indexOf('data-slot="tool-heading"');
    const badge = html.indexOf('data-slot="status-badge"');
    expect(badge).toBeGreaterThan(heading);
    if (code) expect(badge).toBeLessThan(html.indexOf("data-code"));
  });
});

describe("CantCheckoutPanel (frame 10)", () => {
  it("says the tool is already out, nothing was saved, and names no holder", () => {
    const id08 = TOOLS.find((t) => t.code === "ID-08")!;
    const html = renderToStaticMarkup(<CantCheckoutPanel tool={id08} onFindAnother={noop} />);
    expect(html).toContain("Already checked out");
    expect(html).toContain("Someone else has ID-08 right now");
    expect(html).toContain("Nothing was saved.");
    expect(html).toContain("Find another tool");
    expect(html).not.toMatch(/Alex|Sam|Jordan/);
  });
});
