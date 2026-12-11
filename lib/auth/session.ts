import "server-only";
/**
 * The signed-in person for this request (Lane B, plan §2.5 / §2.4).
 *
 * getSession():
 *  - verifies the JWT with supabase.auth.getClaims() (never trusts client input);
 *  - reads the caller's own people row through the user's session client (RLS: own row);
 *  - asks the database for the acting role: my_acting_role() is 'manager' only when
 *    people.is_manager AND this JWT's session_id has an app_sessions row with
 *    acting_role 'manager'. Anything else — including a manager who signed in as
 *    crew, or a session with no row — is 'crew'.
 *  - returns null when signed out, when the user has no people row, or on any error.
 * Wrapped in React cache() so a request does the lookup once.
 */
import { cache } from "react";
import type { RosterPerson, Session } from "@/lib/contracts";
import { supabasePublicEnv } from "@/lib/supabase/config";
import { createTypedServerClient } from "./internal";

export const getSession = cache(async (): Promise<Session | null> => {
  if (!supabasePublicEnv()) return null;
  try {
    const supabase = await createTypedServerClient();
    const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
    const sub = claimsData?.claims?.sub;
    if (claimsError || typeof sub !== "string" || !sub) return null;

    const [personResult, roleResult] = await Promise.all([
      supabase.from("people").select("id, display_name, initials").eq("id", sub).maybeSingle(),
      supabase.rpc("my_acting_role"),
    ]);
    const person = personResult.data;
    if (personResult.error || !person) return null;

    return {
      personId: person.id,
      displayName: person.display_name,
      initials: person.initials,
      // Fail closed: only an explicit 'manager' from the database is manager.
      actingRole: !roleResult.error && roleResult.data === "manager" ? "manager" : "crew",
    };
  } catch {
    return null;
  }
});

/**
 * The sign-in name picker (sign_in_roster(); works signed out, as anon).
 * An empty array means first run ("No one is set up yet"), so a failed lookup
 * must NOT look empty: on a database error this throws a plain Error (no
 * details) and the page's error boundary shows instead. Returns [] only when
 * Supabase is not configured at all (scaffold / local without env).
 */
export async function getRoster(): Promise<RosterPerson[]> {
  if (!supabasePublicEnv()) return [];
  const supabase = await createTypedServerClient();
  const { data, error } = await supabase.rpc("sign_in_roster");
  if (error || !Array.isArray(data)) throw new Error("Could not load the sign-in roster.");
  return data.map((row) => ({
    id: row.id,
    displayName: row.display_name,
    initials: row.initials,
    isManager: row.is_manager,
  }));
}
