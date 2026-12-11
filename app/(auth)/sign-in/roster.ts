import "server-only";
/**
 * The sign-in name picker: sign_in_roster() (B, plan §2.2). anon may call it;
 * it returns names, initials and the manager flag only.
 */
import type { RosterPerson } from "@/lib/contracts";
import { createClient } from "@/lib/supabase/server";

interface RosterRow {
  id: string;
  display_name: string;
  initials: string;
  is_manager: boolean;
}

export type RosterResult = { ok: true; roster: RosterPerson[] } | { ok: false };

export async function getRoster(): Promise<RosterResult> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("sign_in_roster");
    if (error || !Array.isArray(data)) return { ok: false };
    const roster = (data as RosterRow[])
      .map((r) => ({ id: r.id, displayName: r.display_name, initials: r.initials, isManager: Boolean(r.is_manager) }))
      .sort((a, b) => a.displayName.localeCompare(b.displayName));
    return { ok: true, roster };
  } catch {
    return { ok: false };
  }
}
