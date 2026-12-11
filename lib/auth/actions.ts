"use server";
/**
 * SCAFFOLD STUB — owned by Lane B after the fork (plan §2.5).
 *
 * Signatures are fixed so Lane A's sign-in UI and the shell can call them.
 * Every stub returns { ok:false, code:'UNKNOWN' } until Lane B lands.
 */
import { redirect } from "next/navigation";
import type { ActingRole, AddCrewResult, SignInResult } from "@/lib/contracts";
import { supabasePublicEnv } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

/** Sign in as an existing person with a picked role. */
export async function signIn(personId: string, role: ActingRole): Promise<SignInResult> {
  void personId;
  void role;
  return { ok: false, code: "UNKNOWN" };
}

/** First run only: the roster is empty, this person becomes manager. */
export async function startFirstRun(displayName: string): Promise<SignInResult> {
  void displayName;
  return { ok: false, code: "UNKNOWN" };
}

/** Manager-only: add a test crew member (always crew). */
export async function addCrewMember(displayName: string): Promise<AddCrewResult> {
  void displayName;
  return { ok: false, code: "UNKNOWN" };
}

/** Sign out of this session and go to /sign-in. */
export async function signOut(): Promise<void> {
  if (supabasePublicEnv()) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  redirect("/sign-in");
}
