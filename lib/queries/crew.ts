import "server-only";
/**
 * Crew read queries (Lane A). User's session client only, never the service role.
 *
 * - getCrewTools(): crew_tools() RPC (B, plan §2.2). Never returns who holds a tool.
 * - getMyCheckouts(personId): the caller's own open checkouts (RLS: own rows for crew;
 *   managers see all rows, so we always filter by person_id as well).
 *
 * Both return a result object instead of throwing, so pages can render the
 * S2 / S4 error states in place.
 */
import type { MyCheckout, ToolListItem, ToolStatus } from "@/lib/contracts";
import { createClient } from "@/lib/supabase/server";

export type QueryResult<T> = { ok: true; data: T; loadedAt: string } | { ok: false };

const STATUSES: readonly ToolStatus[] = ["available", "checked_out", "with_you"];

interface CrewToolRow {
  id: string;
  code: string;
  name: string;
  status: string;
}

interface MyCheckoutRow {
  id: string;
  tool_id: string;
  checked_out_at: string;
  due_on: string;
  tools: { code: string; name: string } | { code: string; name: string }[] | null;
}

/** Map crew_tools() rows to the contract. Unknown statuses read as checked out (never "available"). */
export function toToolListItems(rows: CrewToolRow[]): ToolListItem[] {
  return rows.map((r) => ({
    id: r.id,
    code: r.code,
    name: r.name,
    status: (STATUSES as readonly string[]).includes(r.status) ? (r.status as ToolStatus) : "checked_out",
  }));
}

export function toMyCheckouts(rows: MyCheckoutRow[]): MyCheckout[] {
  const out: MyCheckout[] = [];
  for (const r of rows) {
    const tool = Array.isArray(r.tools) ? r.tools[0] : r.tools;
    if (!tool) continue;
    out.push({
      id: r.id,
      toolId: r.tool_id,
      toolCode: tool.code,
      toolName: tool.name,
      checkedOutAt: r.checked_out_at,
      dueOn: r.due_on,
    });
  }
  // Oldest due first: overdue tools sit at the top.
  return out.sort((a, b) => a.dueOn.localeCompare(b.dueOn) || a.toolCode.localeCompare(b.toolCode));
}

/** Every active tool for crew Find, with status. Filtering by text happens on the client. */
export async function getCrewTools(): Promise<QueryResult<ToolListItem[]>> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("crew_tools", { q: "" });
    if (error || !Array.isArray(data)) return { ok: false };
    const items = toToolListItems(data as CrewToolRow[]).sort((a, b) => a.name.localeCompare(b.name));
    return { ok: true, data: items, loadedAt: new Date().toISOString() };
  } catch {
    return { ok: false };
  }
}

/** The signed-in person's own open checkouts. */
export async function getMyCheckouts(personId: string): Promise<QueryResult<MyCheckout[]>> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("checkouts")
      .select("id, tool_id, checked_out_at, due_on, tools(code, name)")
      .eq("person_id", personId)
      .is("checked_in_at", null)
      .order("due_on", { ascending: true });
    if (error || !Array.isArray(data)) return { ok: false };
    return { ok: true, data: toMyCheckouts(data as MyCheckoutRow[]), loadedAt: new Date().toISOString() };
  } catch {
    return { ok: false };
  }
}
