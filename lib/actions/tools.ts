"use server";
/**
 * Manager tool admin actions (Lane B, story 10).
 *
 * Both call requireManager() FIRST (plan §2.4 layer 3) and use the user's own
 * session client; the database (RLS on tools insert, retire_tool()'s
 * is_manager() check) is the backstop. Never throws to the client.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { requireManager } from "@/lib/auth/require-manager";
import type { Tool, ToolAdminResult } from "@/lib/contracts";
import type { Database, Tables } from "@/lib/db/types";
import { createClient } from "@/lib/supabase/server";

/** Same rule as the tools.code check constraint. */
const CODE_RE = /^[A-Z]{1,4}-[0-9]{1,4}$/;
const NAME_MAX = 60;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function db(): Promise<SupabaseClient<Database>> {
  return (await createClient()) as unknown as SupabaseClient<Database>;
}

function toTool(row: Pick<Tables<"tools">, "id" | "code" | "name" | "retired_at" | "created_at">): Tool {
  return { id: row.id, code: row.code, name: row.name, retiredAt: row.retired_at, createdAt: row.created_at };
}

function revalidateToolPages() {
  revalidatePath("/manager/tools");
  revalidatePath("/manager/who-has-what");
  revalidatePath("/manager/tools/[id]/history", "page");
  revalidatePath("/find");
}

type PgError = { code?: string | null; message?: string | null } | null | undefined;

function isForbidden(error: PgError): boolean {
  // 42501 = insufficient_privilege (RLS / grants); FORBIDDEN = our raised code.
  return error?.code === "42501" || error?.message === "FORBIDDEN";
}

/**
 * Add a tool. The code is trimmed and uppercased BEFORE validating, so
 * " ag-2 " becomes "AG-2" and a taken code shows "already used by …",
 * not a format error.
 */
export async function addTool(code: string, name: string): Promise<ToolAdminResult> {
  const access = await requireManager();
  if (!access.ok) return { ok: false, code: "FORBIDDEN" };

  const normalizedCode = String(code ?? "").trim().toUpperCase();
  const trimmedName = String(name ?? "").trim();
  if (!CODE_RE.test(normalizedCode)) return { ok: false, code: "BAD_CODE" };
  if (!trimmedName || trimmedName.length > NAME_MAX) return { ok: false, code: "BAD_NAME" };

  try {
    const supabase = await db();
    const { data, error } = await supabase
      .from("tools")
      .insert({ code: normalizedCode, name: trimmedName })
      .select("id, code, name, retired_at, created_at")
      .single();

    if (error) {
      if (error.code === "23505") {
        // tools_code_upper_key: codes are stored uppercase (trigger + check), so eq on the
        // normalized code is the upper(code) lookup.
        const { data: existing } = await supabase
          .from("tools")
          .select("name")
          .eq("code", normalizedCode)
          .maybeSingle();
        return existing?.name
          ? { ok: false, code: "CODE_TAKEN", takenByToolName: existing.name }
          : { ok: false, code: "CODE_TAKEN" };
      }
      if (isForbidden(error)) return { ok: false, code: "FORBIDDEN" };
      if (error.message === "NOT_SIGNED_IN") return { ok: false, code: "NOT_SIGNED_IN" };
      if (error.code === "23514") return { ok: false, code: "BAD_CODE" };
      return { ok: false, code: "UNKNOWN" };
    }
    if (!data) return { ok: false, code: "UNKNOWN" };

    revalidateToolPages();
    return { ok: true, tool: toTool(data) };
  } catch {
    return { ok: false, code: "UNKNOWN" };
  }
}

/** Retire a tool. Refused while it is checked out (TOOL_CHECKED_OUT: "Check it in first"). */
export async function retireTool(toolId: string): Promise<ToolAdminResult> {
  const access = await requireManager();
  if (!access.ok) return { ok: false, code: "FORBIDDEN" };
  if (typeof toolId !== "string" || !UUID_RE.test(toolId)) return { ok: false, code: "UNKNOWN" };

  try {
    const supabase = await db();
    const { data, error } = await supabase.rpc("retire_tool", { p_tool_id: toolId });
    if (error) {
      if (error.message === "TOOL_CHECKED_OUT") return { ok: false, code: "TOOL_CHECKED_OUT" };
      if (isForbidden(error)) return { ok: false, code: "FORBIDDEN" };
      if (error.message === "NOT_SIGNED_IN") return { ok: false, code: "NOT_SIGNED_IN" };
      return { ok: false, code: "UNKNOWN" };
    }
    const row = Array.isArray(data) ? data[0] : data;
    if (!row) return { ok: false, code: "UNKNOWN" };

    revalidateToolPages();
    return { ok: true, tool: toTool(row) };
  } catch {
    return { ok: false, code: "UNKNOWN" };
  }
}
