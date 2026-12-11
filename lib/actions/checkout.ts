"use server";
/**
 * Check out a tool with the USER's session client (never the service role).
 * The race guard is the DB's unique index checkouts_one_open_per_tool: the
 * loser of a simultaneous checkout gets 23505 and nothing is saved.
 */
import { revalidatePath } from "next/cache";
import type { CheckoutErrorCode, CheckoutResult } from "@/lib/contracts";
import { yardToday } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";

/** Refresh Find and My tools. A refresh failure must never turn a saved checkout into an error. */
function refresh() {
  for (const path of ["/find", "/my-tools"]) {
    try {
      revalidatePath(path);
    } catch {
      // The row is saved; the pages refresh on the next navigation.
    }
  }
}

export async function checkoutTool(toolId: string, dueOn: string): Promise<CheckoutResult> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dueOn) || dueOn < yardToday()) return { ok: false, code: "BAD_DATE" };
  try {
    const supabase = await createClient();
    const { data: auth } = await supabase.auth.getUser();
    const me = auth.user?.id;
    if (!me) return { ok: false, code: "NOT_SIGNED_IN" };

    const { data, error } = await supabase
      .from("checkouts")
      .insert({ tool_id: toolId, due_on: dueOn })
      .select("id, tool_id, person_id, checked_out_at, due_on, checked_in_at")
      .single();

    refresh();
    if (data) {
      return {
        ok: true,
        checkout: {
          id: data.id,
          toolId: data.tool_id,
          personId: data.person_id,
          checkedOutAt: data.checked_out_at,
          dueOn: data.due_on,
          checkedInAt: data.checked_in_at,
        },
      };
    }

    const text = `${error?.message} ${error?.details} ${error?.hint}`;
    let code: CheckoutErrorCode = "UNKNOWN";
    if (error?.code === "23505" && text.includes("checkouts_one_open_per_tool")) {
      // RLS shows crew only their own rows; person_id also keeps a manager (who sees all) honest.
      const { data: mine } = await supabase
        .from("checkouts")
        .select("id")
        .eq("tool_id", toolId)
        .eq("person_id", me)
        .is("checked_in_at", null)
        .maybeSingle();
      code = mine ? "ALREADY_YOURS" : "ALREADY_CHECKED_OUT";
    } else if (text.includes("TOOL_RETIRED")) code = "TOOL_RETIRED";
    else if (text.includes("BAD_DATE")) code = "BAD_DATE";
    else if (error?.code === "23514" || error?.code === "22007" || error?.code === "22008") code = "BAD_DATE";
    return { ok: false, code };
  } catch {
    return { ok: false, code: "UNKNOWN" };
  }
}
