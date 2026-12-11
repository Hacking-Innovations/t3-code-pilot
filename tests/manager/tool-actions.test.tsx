/**
 * addTool / retireTool (story 10) with the REAL requireManager(), and the UI
 * copy their results map to (P04 "already used by …", M10 "Check it in first").
 */
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { JORDAN, SAM, TOOL, createFakeSupabase, demoTables } from "./fake-supabase";

const state = vi.hoisted(() => ({ client: null as unknown }));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/headers", () => ({ cookies: vi.fn(async () => ({ getAll: () => [], set: () => {} })) }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/manager/tools",
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
  redirect: vi.fn(),
}));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn(async () => state.client) }));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: vi.fn(() => {
    throw new Error("tool actions must never use the service-role client");
  }),
}));

import { revalidatePath } from "next/cache";
import { AddToolFields, addToolErrors } from "@/components/manager/add-tool-dialog";
import { RetireBlockedNotice, RetireDialogBody, retireStepFor } from "@/components/manager/retire-dialog";
import type { AdminToolRow } from "@/components/manager/types";
import { addTool, retireTool } from "@/lib/actions/tools";

type Opts = Parameters<typeof createFakeSupabase>[0];

function session(actingRole: "crew" | "manager", extra: Partial<Opts> = {}) {
  const fake = createFakeSupabase({ sub: actingRole === "manager" ? JORDAN : SAM, actingRole, tables: demoTables(), ...extra });
  state.client = fake.client;
  return fake.calls;
}

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://fake.supabase.test");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "fake-anon-key");
  vi.clearAllMocks();
});
afterEach(() => vi.unstubAllEnvs());

const uniqueViolation = { data: null, error: { code: "23505", message: 'duplicate key value violates unique constraint "tools_code_upper_key"' } };

describe("addTool", () => {
  it('trims and uppercases the code before saving (" ag-2 " → "AG-2")', async () => {
    const calls = session("manager");
    const result = await addTool(" ag-2 ", "  Angle grinder  ");
    expect(calls.inserts).toEqual([{ table: "tools", payload: { code: "AG-2", name: "Angle grinder" } }]);
    expect(result).toMatchObject({ ok: true, tool: { code: "AG-2", name: "Angle grinder", retiredAt: null } });
    expect(revalidatePath).toHaveBeenCalledWith("/manager/tools");
    expect(revalidatePath).toHaveBeenCalledWith("/manager/who-has-what");
    expect(revalidatePath).toHaveBeenCalledWith("/find");
  });

  it("a lowercase taken code returns CODE_TAKEN with the existing tool's name (not BAD_CODE)", async () => {
    const calls = session("manager", { onInsert: () => uniqueViolation });
    const result = await addTool("iw-12", "Torque wrench");
    expect(calls.inserts[0]?.payload).toEqual({ code: "IW-12", name: "Torque wrench" });
    expect(result).toEqual({ ok: false, code: "CODE_TAKEN", takenByToolName: "Impact wrench" });
  });

  it("the add-tool form shows “already used by <name>” for CODE_TAKEN", async () => {
    session("manager", { onInsert: () => uniqueViolation });
    const result = await addTool("iw-12", "Torque wrench");
    if (result.ok) throw new Error("expected CODE_TAKEN");
    const errors = addToolErrors(result, "iw-12");
    const html = renderToStaticMarkup(<AddToolFields name="Torque wrench" code="iw-12" errors={errors} />);
    expect(html).toContain("IW-12 is already used by Impact wrench. Try another code.");
    expect(html).toContain('aria-invalid="true"');
  });

  it('returns BAD_CODE for "AG2" without touching the database', async () => {
    const calls = session("manager");
    expect(await addTool("AG2", "Angle grinder")).toEqual({ ok: false, code: "BAD_CODE" });
    expect(calls.inserts).toEqual([]);
  });

  it("returns BAD_NAME for an empty name", async () => {
    session("manager");
    expect(await addTool("AG-2", "   ")).toEqual({ ok: false, code: "BAD_NAME" });
  });

  it("returns FORBIDDEN for a crew session without touching tools", async () => {
    const calls = session("crew");
    expect(await addTool("AG-2", "Angle grinder")).toEqual({ ok: false, code: "FORBIDDEN" });
    expect(calls.inserts).toEqual([]);
    expect(calls.from).not.toContain("tools");
  });

  it("returns FORBIDDEN for a manager in a crew-only session", async () => {
    const fake = createFakeSupabase({ sub: JORDAN, actingRole: "crew", tables: demoTables() });
    state.client = fake.client;
    expect(await addTool("AG-2", "Angle grinder")).toEqual({ ok: false, code: "FORBIDDEN" });
    expect(fake.calls.inserts).toEqual([]);
  });
});

describe("retireTool", () => {
  const lll03: AdminToolRow = {
    id: TOOL.LL03,
    code: "LL-03",
    name: "Laser level",
    retiredAt: null,
    createdAt: "2026-11-09T17:02:00Z",
    createdByName: "Jordan P.",
    status: "checked_out",
    holderName: "Jordan P.",
    holderInitials: "JP",
    checkedOutAt: "2026-11-26T15:00:00Z",
    dueOn: "2026-12-03",
    daysLate: 0,
    lastMovedAt: "2026-11-26T15:00:00Z",
    timesOut: 1,
  };

  it("maps TOOL_CHECKED_OUT and the dialog shows “Check it in first”", async () => {
    const calls = session("manager", {
      rpc: { retire_tool: () => ({ data: null, error: { code: "P0001", message: "TOOL_CHECKED_OUT" } }) },
    });
    const result = await retireTool(TOOL.LL03);
    expect(result).toEqual({ ok: false, code: "TOOL_CHECKED_OUT" });
    expect(calls.rpc).toContain("retire_tool");
    expect(retireStepFor(result)).toBe("blocked");

    const html = renderToStaticMarkup(<RetireDialogBody tool={lll03} step="blocked" />);
    expect(html).toContain("Can&#x27;t retire LL-03 yet");
    expect(html).toContain("Check it in first");
    expect(html).toContain("LL-03 is checked out, so it can&#x27;t be retired.");
    expect(html).toContain("Out with Jordan P.");
    expect(renderToStaticMarkup(<RetireBlockedNotice code="LL-03" />)).toContain("Check it in first");
  });

  it("retires an available tool", async () => {
    session("manager", {
      rpc: {
        retire_tool: (args) => ({
          data: { id: args?.p_tool_id, code: "HS-02", name: "Hole saw kit", retired_at: "2026-11-30T16:00:00Z", created_at: "2026-10-30T17:00:00Z" },
          error: null,
        }),
      },
    });
    const result = await retireTool(TOOL.HS02);
    expect(result).toMatchObject({ ok: true, tool: { id: TOOL.HS02, code: "HS-02", retiredAt: "2026-11-30T16:00:00Z" } });
    expect(revalidatePath).toHaveBeenCalledWith("/manager/tools");
  });

  it("returns FORBIDDEN for a crew session without calling retire_tool", async () => {
    const calls = session("crew");
    expect(await retireTool(TOOL.HS02)).toEqual({ ok: false, code: "FORBIDDEN" });
    expect(calls.rpc).not.toContain("retire_tool");
  });

  it("the confirm step shows M09 copy", () => {
    const html = renderToStaticMarkup(
      <RetireDialogBody tool={{ ...lll03, id: TOOL.HS02, code: "HS-02", name: "Hole saw kit", status: "available", holderName: null }} step="confirm" />,
    );
    expect(html).toContain("Retire HS-02?");
    expect(html).toContain("Crew won&#x27;t see it in the pick list anymore.");
    expect(html).toContain("Retire tool");
  });
});
