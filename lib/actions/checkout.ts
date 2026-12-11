"use server";
/**
 * SCAFFOLD STUB — owned by Lane D (the race winner) after the fork.
 *
 * Plain insert of (tool_id, due_on) with the USER's session client.
 * Every error maps to UNKNOWN. Lane D replaces the error mapping
 * (23505 on checkouts_one_open_per_tool → ALREADY_CHECKED_OUT / ALREADY_YOURS,
 * TOOL_RETIRED, BAD_DATE) and adds revalidatePath('/find') + '/my-tools'.
 * Never use the service-role key here.
 */
import type { CheckoutResult } from "@/lib/contracts";
import { createClient } from "@/lib/supabase/server";

export async function checkoutTool(toolId: string, dueOn: string): Promise<CheckoutResult> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("checkouts")
      .insert({ tool_id: toolId, due_on: dueOn })
      .select("id, tool_id, person_id, checked_out_at, due_on, checked_in_at")
      .single();

    if (error || !data) return { ok: false, code: "UNKNOWN" };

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
  } catch {
    return { ok: false, code: "UNKNOWN" };
  }
}
