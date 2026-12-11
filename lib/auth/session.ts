import "server-only";
/**
 * SCAFFOLD STUB — owned by Lane B after the fork.
 *
 * getSession() returns the signed-in person for this request, or null.
 * Lane B replaces this with the real lookup: people row + my_acting_role()
 * for the current JWT session_id (app_sessions). Until then a signed-in
 * Supabase user is shown as a crew placeholder.
 */
import { cache } from "react";
import type { Session } from "@/lib/contracts";
import { supabasePublicEnv } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

export const getSession = cache(async (): Promise<Session | null> => {
  if (!supabasePublicEnv()) return null;
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const sub = data?.claims?.sub;
  if (!sub) return null;

  // TODO(Lane B): read people + my_acting_role(); never trust client input.
  return {
    personId: sub,
    displayName: "Signed in",
    initials: "??",
    actingRole: "crew",
  };
});
