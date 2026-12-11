import "server-only";
/**
 * Server-only helpers behind lib/auth/actions.ts (Lane B, plan §2.5).
 * Kept out of the "use server" file because that file may only export async
 * server actions, and these helpers must never be callable from the client.
 *
 * Never log tokens, keys or link properties. Person/user ids are not secrets.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ActingRole, SignInResult } from "@/lib/contracts";
import type { Database } from "@/lib/db/types";
import { createClient } from "@/lib/supabase/server";
import { readSessionIdUnverified } from "./jwt";
import { syntheticEmail } from "./validate";

export type AdminClient = SupabaseClient<Database>;

/** The cookie-bound server client (the user's own session), typed with our schema. */
export async function createTypedServerClient(): Promise<SupabaseClient<Database>> {
  return (await createClient()) as unknown as SupabaseClient<Database>;
}

/**
 * Sign `personId` in with `role` and set the session cookie:
 *  1. person exists (people row, service role) → else PERSON_NOT_FOUND;
 *     role 'manager' only when people.is_manager → else NOT_A_MANAGER;
 *  2. one-time login: admin.generateLink(magiclink) — never emailed — then
 *     verifyOtp({ type:'email', token_hash }) on the cookie client (sets the cookie);
 *  3. insert app_sessions(session_id from the new token, person_id, acting_role).
 *     If that fails the new session is signed out and UNKNOWN is returned.
 * Never redirects; the caller decides navigation.
 */
export async function signInPerson(
  admin: AdminClient,
  personId: string,
  role: ActingRole,
): Promise<SignInResult> {
  const { data: person, error: personError } = await admin
    .from("people")
    .select("id, display_name, initials, is_manager")
    .eq("id", personId)
    .maybeSingle();
  if (personError) return { ok: false, code: "UNKNOWN" };
  if (!person) return { ok: false, code: "PERSON_NOT_FOUND" };
  if (role === "manager" && !person.is_manager) return { ok: false, code: "NOT_A_MANAGER" };

  const { data: userData, error: userError } = await admin.auth.admin.getUserById(person.id);
  const email = userData?.user?.email ?? null;
  if (userError || !email) return { ok: false, code: "UNKNOWN" };
  // Defence in depth: only ever mint a login for the person's own synthetic address.
  if (email.toLowerCase() !== syntheticEmail(person.id).toLowerCase()) return { ok: false, code: "UNKNOWN" };

  const { data: linkData, error: linkError } = await admin.auth.admin.generateLink({ type: "magiclink", email });
  const tokenHash = linkData?.properties?.hashed_token;
  if (linkError || !tokenHash) return { ok: false, code: "UNKNOWN" };

  const supabase = await createTypedServerClient();
  const { data: verified, error: verifyError } = await supabase.auth.verifyOtp({ type: "email", token_hash: tokenHash });
  const accessToken = verified?.session?.access_token;
  if (verifyError || !accessToken || verified.user?.id !== person.id) {
    if (accessToken) await signOutLocal(supabase);
    return { ok: false, code: "UNKNOWN" };
  }

  // The token came straight from GoTrue in this request, so decoding without verifying is safe here.
  const sessionId = readSessionIdUnverified(accessToken);
  if (!sessionId) {
    await signOutLocal(supabase);
    return { ok: false, code: "UNKNOWN" };
  }

  let insertFailed = true;
  try {
    const { error: insertError } = await admin
      .from("app_sessions")
      .insert({ session_id: sessionId, person_id: person.id, acting_role: role });
    insertFailed = Boolean(insertError);
  } catch {
    insertFailed = true;
  }
  if (insertFailed) {
    await signOutLocal(supabase);
    return { ok: false, code: "UNKNOWN" };
  }

  return {
    ok: true,
    session: {
      personId: person.id,
      displayName: person.display_name,
      initials: person.initials,
      actingRole: role,
    },
  };
}

/** Ends only this browser's session (other devices keep theirs and their own acting role). */
export async function signOutLocal(supabase: SupabaseClient<Database>): Promise<void> {
  try {
    await supabase.auth.signOut({ scope: "local" });
  } catch {
    // Best effort; the caller already returns UNKNOWN.
  }
}

/**
 * Create the auth user for a new person: id = a fresh UUID, synthetic
 * `<id>@people.invalid` address, email_confirm true. Returns the id or null.
 */
export async function createPersonAuthUser(admin: AdminClient): Promise<string | null> {
  const id = crypto.randomUUID();
  const { data, error } = await admin.auth.admin.createUser({
    id,
    email: syntheticEmail(id),
    email_confirm: true,
  });
  if (error || data?.user?.id !== id) {
    // If GoTrue created a user under a different id (it should not), do not leave it behind.
    if (!error && data?.user?.id) await deleteAuthUserCreatedThisRequest(admin, data.user.id);
    return null;
  }
  return id;
}

/**
 * The only delete in the app (plan §2.5 "Orphaned auth users"): remove the auth
 * user this same request just created, after its people insert failed.
 * Returns true when it is gone; on failure logs the orphan id (not a secret).
 */
export async function deleteAuthUserCreatedThisRequest(admin: AdminClient, userId: string): Promise<boolean> {
  try {
    const { error } = await admin.auth.admin.deleteUser(userId);
    if (!error) return true;
  } catch {
    // fall through to the log below
  }
  console.error(`[auth] orphan auth user left behind after a failed people insert: ${userId}`);
  return false;
}

/** Map a PostgREST error from our RPCs (`raise exception '<CODE>'`) to one of `allowed`, else null. */
export function rpcErrorCode<C extends string>(
  error: { message?: string | null } | null | undefined,
  allowed: readonly C[],
): C | null {
  const message = error?.message ?? "";
  return (allowed as readonly string[]).includes(message) ? (message as C) : null;
}
