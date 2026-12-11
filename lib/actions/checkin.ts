"use server";
/**
 * Check a tool back in (Lane A, story 5). Calls B's check_in_tool(p_tool_id)
 * with the USER's session client. The database closes the open checkout only
 * when it belongs to the caller; otherwise it raises NOT_YOURS.
 * Never throws to the client and never uses the service-role key.
 */
import { revalidatePath } from "next/cache";
import type { CheckinErrorCode, CheckinResult } from "@/lib/contracts";
import { createClient } from "@/lib/supabase/server";

interface CheckoutRow {
  id: string;
  tool_id: string;
  person_id: string;
  checked_out_at: string;
  due_on: string;
  checked_in_at: string | null;
}

function codeFor(error: { message?: string; code?: string; details?: string; hint?: string }): CheckinErrorCode {
  const text = [error.message, error.details, error.hint].filter(Boolean).join(" ");
  if (/NOT_YOURS/.test(text)) return "NOT_YOURS";
  if (/NOT_SIGNED_IN/.test(text) || error.code === "PGRST301") return "NOT_SIGNED_IN";
  return "UNKNOWN";
}

export async function checkinTool(toolId: string): Promise<CheckinResult> {
  if (typeof toolId !== "string" || toolId.length === 0) return { ok: false, code: "UNKNOWN" };
  try {
    const supabase = await createClient();
    const { data: claims } = await supabase.auth.getClaims();
    if (!claims?.claims?.sub) return { ok: false, code: "NOT_SIGNED_IN" };

    const { data, error } = await supabase.rpc("check_in_tool", { p_tool_id: toolId });
    if (error) return { ok: false, code: codeFor(error) };

    const row = (Array.isArray(data) ? data[0] : data) as CheckoutRow | null | undefined;
    if (!row) return { ok: false, code: "UNKNOWN" };

    revalidatePath("/find");
    revalidatePath("/my-tools");

    return {
      ok: true,
      checkout: {
        id: row.id,
        toolId: row.tool_id,
        personId: row.person_id,
        checkedOutAt: row.checked_out_at,
        dueOn: row.due_on,
        checkedInAt: row.checked_in_at,
      },
    };
  } catch {
    return { ok: false, code: "UNKNOWN" };
  }
}
