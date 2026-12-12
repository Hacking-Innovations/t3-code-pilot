/**
 * Manager screens render the Paper copy (stories 7–11) for a manager session.
 */
import { renderToStaticMarkup } from "react-dom/server";
import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { JORDAN, SAM, TOOL, createFakeSupabase, demoTables } from "./fake-supabase";

const state = vi.hoisted(() => ({ client: null as unknown, params: new URLSearchParams() }));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/headers", () => ({ cookies: vi.fn(async () => ({ getAll: () => [], set: () => {} })) }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/manager/who-has-what",
  useSearchParams: () => state.params,
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
  redirect: vi.fn(),
}));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn(async () => state.client) }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));

import CrewPage from "@/app/(app)/manager/crew/page";
import OverduePage from "@/app/(app)/manager/overdue/page";
import PeopleNewPage from "@/app/(app)/manager/people/new/page";
import ToolHistoryPage from "@/app/(app)/manager/tools/[id]/history/page";
import ToolsPage from "@/app/(app)/manager/tools/page";
import TopToolsPage from "@/app/(app)/manager/top-tools/page";
import WhoHasWhatPage from "@/app/(app)/manager/who-has-what/page";
import { AddCrewFields, addCrewErrorMessage } from "@/components/manager/add-crew-form";
import { AddToolFields, addToolErrors, emptyFieldErrors } from "@/components/manager/add-tool-dialog";
import { getWhoHasWhat } from "@/lib/queries/manager";

function manager(tables = demoTables()) {
  const fake = createFakeSupabase({ sub: JORDAN, actingRole: "manager", tables });
  state.client = fake.client;
  return fake.calls;
}

async function render(page: unknown, props: unknown = {}): Promise<string> {
  const element = await (page as (p: unknown) => Promise<ReactElement>)(props);
  // Strip comment nodes React leaves between text parts.
  return renderToStaticMarkup(element).replace(/<!-- -->/g, "");
}

const sp = (q?: string) => ({ searchParams: Promise.resolve(q ? { q } : {}) });

beforeEach(() => {
  state.params = new URLSearchParams();
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://fake.supabase.test");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "fake-anon-key");
});
afterEach(() => vi.unstubAllEnvs());

describe("who has what (story 7)", () => {
  it("puts the most overdue first and keeps the incoming order of on-time checkouts", async () => {
    const tables = demoTables();
    const [threeDays, twoDays, pipe, laser, impact] = tables.v_who_has_what;
    manager({ ...tables, v_who_has_what: [impact, twoDays, pipe, threeDays, laser] });

    const rows = await getWhoHasWhat();
    expect(rows.map((row) => row.toolCode)).toEqual(["CD-07", "HD-05", "ID-08", "PT-04", "LL-03"]);
  });

  it("preserves ties and treats a checkout due today as on time", async () => {
    const tables = demoTables();
    const [drill, hammer, pipe, laser] = tables.v_who_has_what;
    const tied = { ...hammer, days_late: drill.days_late, due_on: drill.due_on };
    const today = { ...pipe, due_on: "2026-11-30" };
    manager({ ...tables, v_who_has_what: [laser, tied, today, drill] });

    const rows = await getWhoHasWhat();
    expect(rows.map((row) => row.toolCode)).toEqual(["HD-05", "CD-07", "LL-03", "PT-04"]);
  });

  it("shows red overdue badges with days late in both the table and phone cards", async () => {
    const tables = demoTables();
    const [drill, hammer, pipe] = tables.v_who_has_what;
    const oneDay = { ...hammer, days_late: 1, due_on: "2026-11-29" };
    manager({ ...tables, v_who_has_what: [pipe, oneDay, drill] });

    const html = await render(WhoHasWhatPage, sp());
    const layouts = html.match(/<tbody.*?<\/tbody>|<ul.*?<\/ul>/g) ?? [];
    expect(layouts).toHaveLength(2);
    for (const layout of layouts) {
      expect(layout.match(/Cordless drill|Hammer drill|Pipe threader/g)).toEqual([
        "Cordless drill", "Hammer drill", "Pipe threader",
      ]);
      expect(layout.match(/data-overdue="true"/g)).toHaveLength(2);
      const badges = layout.match(/<span[^>]*bg-destructive[^>]*>.*?<\/span>/g) ?? [];
      expect(badges.map((badge) => badge.replace(/<[^>]+>/g, ""))).toEqual(["Overdue · 3 days", "Overdue · 1 day"]);
    }
  });

  it("lists every open checkout with summary, overdue link and yard today", async () => {
    manager();
    const html = await render(WhoHasWhatPage, sp());
    expect(html).toContain("Manager view");
    expect(html).toContain("Every tool that&#x27;s out right now.");
    expect(html).toContain("Today is Mon Nov 30.");
    expect(html).toContain('href="/manager/overdue"');
    expect(html).toContain("Overdue (2)");
    expect(html).toContain("2 overdue");
    expect(html).toContain("5 tools out · 3 people");
    expect(html).toContain('<option value="" selected="">All crew</option>');
    expect(html.match(/<option /g)).toHaveLength(4);
    expect(html.split("<tbody")[1].match(/<tr /g)).toHaveLength(5);
    expect(html.match(/<li>/g)).toHaveLength(5);
    expect(html).toContain("Overdue · 3 days");
    expect(html).toContain("Due tomorrow");
    expect(html).toContain("Was due Fri Nov 27");
    expect(html).toContain(`/manager/tools/${TOOL.PT04}/history`);
  });

  it("restores the crew ID from the URL for both the table and phone cards", async () => {
    manager();
    state.params.set("crew", SAM);
    const html = await render(WhoHasWhatPage, sp());
    expect(html).toContain(`<option value="${SAM}" selected="">Sam K.</option>`);
    expect(html).toContain("3 tools out · 1 person");
    expect(html).toContain("1 overdue");
    const [table, cards] = html.split("</table>");
    for (const list of [table, cards]) {
      expect(list).toContain("Hammer drill");
      expect(list).toContain("Pipe threader");
      expect(list).toContain("Impact driver");
      expect(list).not.toContain("Cordless drill");
      expect(list).not.toContain("Laser level");
    }
  });

  it("searches within the selected crew member's tools without narrowing the dropdown", async () => {
    manager();
    state.params.set("crew", SAM);
    const html = await render(WhoHasWhatPage, sp("drill"));
    expect(html).toContain("1 of 3 shown · filtered by “drill”");
    expect(html).toContain("Hammer drill");
    expect(html).not.toContain("Cordless drill");
    expect(html).not.toContain("Pipe threader");
    expect(html.match(/<option /g)).toHaveLength(4);
  });

  it("falls back to All crew for a stale crew ID", async () => {
    manager();
    state.params.set("crew", "unknown");
    const html = await render(WhoHasWhatPage, sp());
    expect(html).toContain('<option value="" selected="">All crew</option>');
    expect(html).toContain("5 tools out · 3 people");
  });

  it("filters by crew name (M03)", async () => {
    manager();
    const html = await render(WhoHasWhatPage, sp("sam"));
    expect(html).toContain("3 of 5 shown · filtered by “sam”");
    expect(html).toContain("Hammer drill");
    expect(html).not.toContain("Cordless drill");
  });

  it("shows the no-match state (MS1)", async () => {
    manager();
    const html = await render(WhoHasWhatPage, sp("zz"));
    expect(html).toContain("No tools or crew match “zz”");
    expect(html).toContain("Clear search");
  });

  it("shows the empty state when nothing is out", async () => {
    manager({ ...demoTables(), v_who_has_what: [] });
    const html = await render(WhoHasWhatPage, sp());
    expect(html).toContain("Every tool is on the shelf");
  });
});

describe("overdue (story 8)", () => {
  it("shows only rows past due with days late", async () => {
    const calls = manager();
    const html = await render(OverduePage);
    expect(calls.from).toContain("v_overdue");
    expect(html).toContain("2 tools are overdue");
    expect(html).toContain("3 days late");
    expect(html).toContain("2 days late");
    expect(html).not.toContain("Pipe threader");
  });

  it("shows the empty state", async () => {
    manager({ ...demoTables(), v_overdue: [] });
    const html = await render(OverduePage);
    expect(html).toContain("Nothing is overdue");
    expect(html).toContain("Every checked-out tool is still inside its return date.");
  });
});

describe("top tools this month", () => {
  it("ranks the demo's 11 checkouts on Nov 30, including closed checkouts and retired tools", async () => {
    // DEMO-ONLY-seed.sql offsets, fixed to the fake yard date. The shared
    // fixture already has PT-04's complete history, including both returns.
    const tables = demoTables();
    const others = [
      ["AG-02", "Angle grinder", 10],
      ["CD-07", "Cordless drill", 7],
      ["CS-11", "Circular saw", 3],
      ["HD-05", "Hammer drill", 6],
      ["ID-08", "Impact driver", 0],
      ["IW-12", "Impact wrench", 8],
      ["LL-03", "Laser level", 4],
      ["OM-01", "Old multimeter", 25],
    ] as const;
    tables.v_tools_admin = tables.v_tools_admin.filter((row) => row.id === TOOL.PT04 || row.id === TOOL.HS02);
    tables.v_tool_history = [...tables.v_tool_history];
    others.forEach(([code, name, daysAgo], index) => {
      const id = `0d000000-0000-4000-8000-0000000a000${index}`;
      const at = `2026-11-${String(30 - daysAgo).padStart(2, "0")}T14:00:00Z`;
      const status = code === "OM-01" ? "retired" : "available";
      tables.v_tools_admin.push({ id, code, name, status, last_moved_at: at, times_out: 1 });
      tables.v_tool_history.push({ tool_id: id, event: "checked_out", event_at: at });
    });
    manager(tables);
    const html = await render(TopToolsPage);
    expect(html).toContain("Nov 2026");
    const rows = html.split("<li ").slice(1);
    expect(rows).toHaveLength(9);
    expect(rows[0]).toMatch(/PT-04.*Pipe threader.*3 checkouts.*width:100%/);
    expect(rows[0]).toContain(`/manager/tools/${TOOL.PT04}/history`);
    others.forEach(([code], index) => {
      expect(rows[index + 1]).toContain(code);
      expect(rows[index + 1]).toMatch(/1 checkout<.*width:33\.3/);
    });
    expect(html).not.toContain("HS-02");
  });

  it.each([
    ["2026-11-01T05:59:59Z", "2026-11-01T06:00:00Z"],
    ["2026-12-01T06:59:59Z", "2026-12-01T07:00:00Z"],
  ])("counts only the November side of Denver midnight between %s and %s", async (before, after) => {
    manager({
      ...demoTables(),
      v_tool_history: [before, after].map((event_at) => ({ tool_id: TOOL.PT04, event: "checked_out", event_at })),
    });
    expect(await render(TopToolsPage)).toContain("1 checkout<");
  });

  it("shows a friendly empty month even when a prior checkout was returned this month", async () => {
    manager({
      ...demoTables(),
      v_tool_history: [
        { tool_id: TOOL.PT04, event: "checked_out", event_at: "2026-10-31T14:00:00Z" },
        { tool_id: TOOL.PT04, event: "checked_in", event_at: "2026-11-02T14:00:00Z" },
      ],
    });
    const html = await render(TopToolsPage);
    expect(html).toContain("No checkouts yet this month");
    expect(html).not.toContain("Pipe threader");
  });
});

describe("tools (story 10)", () => {
  it("lists tools with tab counts, history links and Retire only for active tools", async () => {
    manager();
    const html = await render(ToolsPage, sp());
    expect(html).toContain("Add new tools or retire ones you no longer use.");
    expect(html).toContain("Add tool");
    expect(html).toContain("All 6");
    expect(html).toContain("Available 2");
    expect(html).toContain("Checked out 3");
    expect(html).toContain("Retired 1");
    expect(html).toContain("Old multimeter");
    expect(html).toContain("Retired tools stay here for history. They never show in the crew pick list.");
    expect(html).toContain(`/manager/tools/${TOOL.OM01}/history`);
    expect(html).not.toMatch(/Retire<span class="sr-only"> OM-01/);
    expect(html).toMatch(/Retire<span class="sr-only"> HS-02/);
  });

  it("form copy: empty fields and code hint (MS1)", () => {
    const html = renderToStaticMarkup(<AddToolFields name="" code="" errors={emptyFieldErrors("", "")} />);
    expect(html).toContain("Enter a tool name.");
    expect(html).toContain("Enter a short code.");
    const preview = renderToStaticMarkup(<AddToolFields name="Torque wrench" code="tw-21" />);
    expect(preview).toContain("Crew will see");
    expect(preview).toContain("TW-21");
    expect(preview).toContain("Letters, a dash, then numbers. Shown on the tool tag.");
    expect(addToolErrors({ ok: false, code: "FORBIDDEN" }, "x").form).toMatch(/manager/);
  });
});

describe("tool history (story 9)", () => {
  it("shows the timeline newest first with Out now and the summary card", async () => {
    manager();
    const html = await render(ToolHistoryPage, { params: Promise.resolve({ id: TOOL.PT04 }) });
    expect(html).toContain("Out with Sam K.");
    expect(html).toContain("Out now");
    expect(html).toContain("Added to tools");
    expect(html).toContain("Wed Nov 25 · 7:12 AM · due back Tue Dec 1");
    expect(html).toContain("3 since Nov 9");
    const newest = html.indexOf("Wed Nov 25 · 7:12 AM");
    const added = html.indexOf("Mon Nov 9 · 10:02 AM");
    expect(newest).toBeGreaterThan(-1);
    expect(added).toBeGreaterThan(newest);
  });

  it("shows “Never checked out yet” for a tool with only the added event", async () => {
    manager();
    const html = await render(ToolHistoryPage, { params: Promise.resolve({ id: TOOL.HS02 }) });
    expect(html).toContain("Never checked out yet");
    expect(html).toContain("Added by Jordan P. on Mon Nov 9. Check-outs will show here.");
  });

  it("shows a friendly state for an unknown id and never queries for a non-uuid", async () => {
    const calls = manager();
    const html = await render(ToolHistoryPage, { params: Promise.resolve({ id: "not-a-tool" }) });
    expect(html).toContain("We couldn&#x27;t find that tool");
    expect(calls.from.filter((table) => table.startsWith("v_"))).toEqual([]);

    manager();
    const unknown = await render(ToolHistoryPage, {
      params: Promise.resolve({ id: "99999999-0000-4000-8000-000000000000" }),
    });
    expect(unknown).toContain("We couldn&#x27;t find that tool");
  });
});

describe("crew (story 11)", () => {
  it("lists people with roles and no add/edit/remove controls", async () => {
    manager();
    const html = await render(CrewPage);
    expect(html).toContain("Everyone who can check tools out. 3 people.");
    expect(html).toContain("Manager + Crew member");
    expect(html).toContain("Find, My tools, all manager pages");
    expect(html).toContain("People are set up for the demo");
    expect(html).not.toMatch(/<button/);
    expect(html).not.toContain("/manager/people/new");
    expect(html).not.toMatch(/>(Add|Edit|Remove)\b/);
  });
});

describe("add a test crew member", () => {
  it("renders the form", async () => {
    manager();
    const html = await render(PeopleNewPage);
    expect(html).toContain("Add a test crew member");
    expect(html).toContain("Add crew member");
    expect(html).toMatch(/<label[^>]*for="[^"]+"[^>]*>Name<\/label>/);
  });

  it("shows NAME_TAKEN / INVALID_NAME errors and the success message", () => {
    const taken = renderToStaticMarkup(<AddCrewFields name="Sam K." error={addCrewErrorMessage("NAME_TAKEN")} />);
    expect(taken).toContain("Someone already has that name.");
    const invalid = renderToStaticMarkup(<AddCrewFields name="" error={addCrewErrorMessage("INVALID_NAME")} />);
    expect(invalid).toContain("Enter a name from 1 to 40 characters.");
    const added = renderToStaticMarkup(<AddCrewFields name="" added="Riley T." />);
    expect(added).toContain("Riley T. added as a crew member");
  });
});
