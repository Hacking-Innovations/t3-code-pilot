/**
 * Double-checkout race against a faithful fake of the Supabase session client:
 * the partial unique index checkouts_one_open_per_tool (23505), the TOOL_RETIRED
 * trigger, the due_on check, and RLS (crew see own checkouts, managers see all).
 * Each request resolves after random latency, so concurrent calls interleave.
 */
import { AsyncLocalStorage } from "node:async_hooks";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

type Row = { id: string; tool_id: string; person_id: string; checked_out_at: string; due_on: string; checked_in_at: string | null };
const h = vi.hoisted(() => ({
  user: null as unknown as import("node:async_hooks").AsyncLocalStorage<string | null>,
  rows: [] as Row[],
  retired: new Set<string>(),
  managers: new Set<string>(),
  revalidated: [] as string[],
  /** When set, the DB trigger raises BAD_DATE (P0001) as Lane B's does. */
  triggerBadDate: false,
  /** When set, revalidatePath throws. */
  revalidateThrows: false,
}));
h.user = new AsyncLocalStorage<string | null>();

const latency = () => new Promise((r) => setTimeout(r, Math.random() * 5));

function fakeClient(me: string | null) {
  return {
    auth: { getUser: async () => (await latency(), { data: { user: me ? { id: me } : null } }) },
    from: () => ({
      insert: (v: Record<string, string>) => ({
        select: () => ({
          single: async () => {
            await latency();
            if (!me || Object.keys(v).join() !== "tool_id,due_on") return { data: null, error: { code: "42501", message: "permission denied" } };
            if (h.triggerBadDate) return { data: null, error: { code: "P0001", message: "BAD_DATE" } };
            if (h.retired.has(v.tool_id)) return { data: null, error: { code: "P0001", message: "TOOL_RETIRED" } };
            if (v.due_on < "2026-12-10") return { data: null, error: { code: "23514", message: "checkouts_due_on_check" } };
            if (h.rows.some((r) => r.tool_id === v.tool_id && !r.checked_in_at))
              return { data: null, error: { code: "23505", message: 'duplicate key value violates unique constraint "checkouts_one_open_per_tool"' } };
            const row = { id: `c${h.rows.length}`, tool_id: v.tool_id, person_id: me, checked_out_at: new Date().toISOString(), due_on: v.due_on, checked_in_at: null };
            h.rows.push(row);
            return { data: row, error: null };
          },
        }),
      }),
      select: () => {
        const filters: [keyof Row, unknown][] = [];
        const q = {
          eq: (k: keyof Row, val: unknown) => (filters.push([k, val]), q),
          is: (k: keyof Row, val: unknown) => (filters.push([k, val]), q),
          maybeSingle: async () => {
            await latency();
            const visible = h.rows.filter((r) => r.person_id === me || h.managers.has(me ?? ""));
            const found = visible.filter((r) => filters.every(([k, val]) => r[k] === val));
            return { data: found[0] ?? null, error: null };
          },
        };
        return q;
      },
    }),
  };
}

vi.mock("@/lib/supabase/server", () => ({ createClient: async () => fakeClient(h.user.getStore() ?? null) }));
vi.mock("next/cache", () => ({
  revalidatePath: (p: string) => {
    if (h.revalidateThrows) throw new Error("revalidate failed");
    h.revalidated.push(p);
  },
}));
vi.mock("@/lib/dates", () => ({ yardToday: () => "2026-12-10" }));

const { checkoutTool } = await import("@/lib/actions/checkout");
const { CheckoutResultAlert, statusAfterCheckout } = await import("@/components/checkout/checkout-result-alert");
const as = (who: string | null, tool = "iw-12", due = "2026-12-12") => h.user.run(who, () => checkoutTool(tool, due));

beforeEach(() => {
  h.rows.length = 0;
  h.revalidated.length = 0;
  h.retired = new Set(["om-01"]);
  h.managers = new Set(["jordan"]);
  h.triggerBadDate = false;
  h.revalidateThrows = false;
});

describe("double checkout", () => {
  it("two crew at the same moment: exactly one saved, the other ALREADY_CHECKED_OUT, 25/25 rounds", async () => {
    for (let i = 0; i < 25; i++) {
      h.rows.length = 0;
      const results = await Promise.all([as("alex"), as("sam")]);
      expect(results.filter((r) => r.ok)).toHaveLength(1);
      const loser = results.find((r) => !r.ok)!;
      expect(loser).toEqual({ ok: false, code: "ALREADY_CHECKED_OUT" });
      expect(JSON.stringify(loser)).not.toMatch(/alex|sam/);
      expect(h.rows).toHaveLength(1);
    }
    expect(h.revalidated).toEqual(expect.arrayContaining(["/find", "/my-tools"]));
  });

  it("same person double-tap: success, never 'someone else'", async () => {
    for (let i = 0; i < 25; i++) {
      h.rows.length = 0;
      const codes = (await Promise.all([as("alex"), as("alex")])).map((r) => (r.ok ? "OK" : r.code)).sort();
      expect(codes).toEqual(["ALREADY_YOURS", "OK"]);
      expect(h.rows).toHaveLength(1);
    }
  });

  it("a manager (who can see every row) losing to crew still gets ALREADY_CHECKED_OUT", async () => {
    await as("alex");
    expect(await as("jordan")).toEqual({ ok: false, code: "ALREADY_CHECKED_OUT" });
  });

  it("retired tool, past date and signed out each give their own code and save nothing", async () => {
    expect(await as("alex", "om-01")).toEqual({ ok: false, code: "TOOL_RETIRED" });
    expect(await as("alex", "iw-12", "2026-12-09")).toEqual({ ok: false, code: "BAD_DATE" });
    expect(await as("alex", "iw-12", "not-a-date")).toEqual({ ok: false, code: "BAD_DATE" });
    expect(await as(null)).toEqual({ ok: false, code: "NOT_SIGNED_IN" });
    expect(h.rows).toHaveLength(0);
  });
});

describe("grafts", () => {
  it("maps Lane B's BAD_DATE trigger error (P0001) to BAD_DATE", async () => {
    h.triggerBadDate = true;
    expect(await as("alex")).toEqual({ ok: false, code: "BAD_DATE" });
    expect(h.rows).toHaveLength(0);
  });

  it("a revalidatePath failure never turns a saved checkout into an error", async () => {
    h.revalidateThrows = true;
    const r = await as("alex");
    expect(r.ok).toBe(true);
    expect(h.rows).toHaveLength(1);
  });
});

describe("frame 16 right", () => {
  const html = (code: "ALREADY_CHECKED_OUT" | "TOOL_RETIRED" | "ALREADY_YOURS") =>
    renderToStaticMarkup(createElement(CheckoutResultAlert, { result: { ok: false, code }, toolCode: "IW-12", onFindAnother: () => {} })).replaceAll("&#x27;", "'");

  it("shows the exact copy with the tool code, a Find another tool button and a Checked out badge", () => {
    expect(html("ALREADY_CHECKED_OUT")).toContain("Someone just checked this out");
    expect(html("ALREADY_CHECKED_OUT")).toContain("IW-12 went out a moment ago. It's not yours, and nothing was saved.");
    expect(html("ALREADY_CHECKED_OUT")).toContain("Find another tool");
    expect(statusAfterCheckout("ALREADY_CHECKED_OUT")).toBe("checked_out");
    expect(html("TOOL_RETIRED")).toContain("IW-12 is out of service");
    expect(html("ALREADY_YOURS")).not.toMatch(/Someone|Find another tool/);
  });

  it("ALREADY_YOURS offers Go to My tools (a link to /my-tools) and no Try again", () => {
    const yours = html("ALREADY_YOURS");
    expect(yours).toContain("Go to My tools");
    expect(yours).toMatch(/<a[^>]*href="\/my-tools"/);
    expect(yours).not.toContain("Try again");
  });

  it("the alert renders no status Badge of its own", () => {
    for (const code of ["ALREADY_CHECKED_OUT", "TOOL_RETIRED", "ALREADY_YOURS"] as const) {
      expect(html(code)).not.toMatch(/data-slot="(status-)?badge"/);
    }
  });
});
