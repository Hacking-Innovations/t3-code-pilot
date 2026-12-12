import "server-only";
/**
 * Manager read queries (Lane B, stories 7–11).
 *
 * - Always the user's OWN session client (cookies), never the service role.
 * - Reads only the v_* manager views. Each view has `where public.is_manager()`,
 *   so a crew JWT gets zero rows even if a page forgot requireManager()
 *   (pages still call requireManager() first — plan §2.4).
 * - "Today" and days-late come from the database (yard_today(), the views).
 * - Throws on a database error so the route's error.tsx shows the MS1 error state.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  AdminToolRow,
  CrewRow,
  HistoryEvent,
  OpenCheckoutRow,
} from "@/components/manager/types";
import { yardToday } from "@/lib/dates";
import type { Database, Views } from "@/lib/db/types";
import { createClient } from "@/lib/supabase/server";

async function db(): Promise<SupabaseClient<Database>> {
  return (await createClient()) as unknown as SupabaseClient<Database>;
}

class ManagerQueryError extends Error {
  constructor(what: string) {
    // No database text in the message: it can reach logs.
    super(`Couldn't load ${what}`);
    this.name = "ManagerQueryError";
  }
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** True for a well-formed uuid (so a typed-in /manager/tools/abc/history never hits the database). */
export function isUuid(value: string): boolean {
  return UUID_RE.test(value);
}

function toOpenCheckout(row: Views<"v_who_has_what">): OpenCheckoutRow {
  return {
    checkoutId: row.checkout_id,
    toolId: row.tool_id,
    toolCode: row.tool_code,
    toolName: row.tool_name,
    personId: row.person_id,
    personName: row.person_name,
    personInitials: row.person_initials,
    checkedOutAt: row.checked_out_at,
    dueOn: row.due_on,
    daysLate: Number(row.days_late) || 0,
  };
}

function toAdminTool(row: Views<"v_tools_admin">): AdminToolRow {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    retiredAt: row.retired_at,
    createdAt: row.created_at,
    createdByName: row.created_by_name,
    status: row.status,
    holderName: row.holder_name,
    holderInitials: row.holder_initials,
    checkedOutAt: row.checked_out_at,
    dueOn: row.due_on,
    daysLate: Number(row.days_late) || 0,
    lastMovedAt: row.last_moved_at,
    timesOut: Number(row.times_out) || 0,
  };
}

/** Today in the yard, from yard_today() (falls back to the same rule in lib/dates). */
export async function getYardToday(): Promise<string> {
  const supabase = await db();
  const { data, error } = await supabase.rpc("yard_today");
  if (error || typeof data !== "string" || !data) return yardToday();
  return data.slice(0, 10);
}

/** Story 7: most overdue first, preserving due date and tool code order for ties. */
export async function getWhoHasWhat(): Promise<OpenCheckoutRow[]> {
  const supabase = await db();
  const { data, error } = await supabase
    .from("v_who_has_what")
    .select("*")
    .order("due_on", { ascending: true })
    .order("tool_code", { ascending: true });
  if (error) throw new ManagerQueryError("who has what");
  // The view reports zero for every on-time checkout, so the stable sort keeps their order.
  return (data ?? []).map(toOpenCheckout).sort((a, b) => b.daysLate - a.daysLate);
}

/** Story 8: only rows past due (due_on < yard_today()), oldest due first. */
export async function getOverdue(): Promise<OpenCheckoutRow[]> {
  const supabase = await db();
  const { data, error } = await supabase
    .from("v_overdue")
    .select("*")
    .order("due_on", { ascending: true })
    .order("tool_code", { ascending: true });
  if (error) throw new ManagerQueryError("the overdue list");
  return (data ?? []).map(toOpenCheckout);
}

/** Count for the nav badge; the same rows as getOverdue(). Returns 0 on error (a badge is not worth a crash). */
export async function getOverdueCount(): Promise<number> {
  const supabase = await db();
  const { count, error } = await supabase.from("v_overdue").select("checkout_id", { count: "exact", head: true });
  if (error) return 0;
  return count ?? 0;
}

/** Story 10: all tools, including retired, by code. */
export async function getToolsAdmin(): Promise<AdminToolRow[]> {
  const supabase = await db();
  const { data, error } = await supabase.from("v_tools_admin").select("*").order("code", { ascending: true });
  if (error) throw new ManagerQueryError("tools");
  return (data ?? []).map(toAdminTool);
}

const EVENT_RANK: Record<HistoryEvent["event"], number> = { checked_in: 2, checked_out: 1, added: 0 };

/**
 * Story 9: one tool and its history, newest first. `tool` is null when the id
 * is not a uuid or no such tool exists (the page shows a friendly empty state).
 */
export async function getToolHistory(toolId: string): Promise<{ tool: AdminToolRow | null; events: HistoryEvent[] }> {
  if (!isUuid(toolId)) return { tool: null, events: [] };
  const supabase = await db();
  const [toolResult, historyResult] = await Promise.all([
    supabase.from("v_tools_admin").select("*").eq("id", toolId).maybeSingle(),
    supabase.from("v_tool_history").select("*").eq("tool_id", toolId).order("event_at", { ascending: false }),
  ]);
  if (toolResult.error || historyResult.error) throw new ManagerQueryError("this tool's history");
  if (!toolResult.data) return { tool: null, events: [] };

  const events: HistoryEvent[] = (historyResult.data ?? []).map((row) => ({
    event: row.event,
    eventAt: row.event_at,
    actorName: row.actor_name,
    actorInitials: row.actor_initials,
    checkoutId: row.checkout_id,
    dueOn: row.due_on,
    isOpen: Boolean(row.is_open),
  }));
  // Newest first; on a timestamp tie the later step of the story wins (in > out > added).
  events.sort((a, b) => {
    const diff = Date.parse(b.eventAt) - Date.parse(a.eventAt);
    return diff !== 0 ? diff : EVENT_RANK[b.event] - EVENT_RANK[a.event];
  });
  return { tool: toAdminTool(toolResult.data), events };
}

/** Story 11: everyone on the roster with a role label. */
export async function getCrew(): Promise<CrewRow[]> {
  const supabase = await db();
  const { data, error } = await supabase
    .from("v_crew")
    .select("*")
    .order("display_name", { ascending: true });
  if (error) throw new ManagerQueryError("the crew");
  return (data ?? []).map((row) => ({
    id: row.id,
    displayName: row.display_name,
    initials: row.initials,
    isManager: row.is_manager,
    roleLabel: row.role_label,
  }));
}
