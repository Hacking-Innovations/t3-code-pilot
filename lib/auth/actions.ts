"use server";
/**
 * Sign-in and account server actions (Lane B, plan §2.5).
 *
 * Every action returns a result from lib/contracts/results.ts and never throws
 * to the client: unexpected failures map to UNKNOWN. signIn / startFirstRun
 * never redirect — the sign-in UI decides where to go next. signOut redirects.
 *
 * Auth users are created ONLY by startFirstRun and addCrewMember (plus the
 * labeled demo-only seed script). If the people insert fails, the auth user
 * created in that same request is deleted (the only delete in the app).
 */
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActingRole, AddCrewErrorCode, AddCrewResult, SignInErrorCode, SignInResult } from "@/lib/contracts";
import { createAdminClient } from "@/lib/supabase/admin";
import { supabasePublicEnv } from "@/lib/supabase/config";
import {
  createPersonAuthUser,
  createTypedServerClient,
  deleteAuthUserCreatedThisRequest,
  rpcErrorCode,
  signInPerson,
  signOutLocal,
} from "./internal";
import { requireManager } from "./require-manager";
import { isActingRole, isUuid, normalizeDisplayName } from "./validate";

/** Sign in as an existing person with a picked role. */
export async function signIn(personId: string, role: ActingRole): Promise<SignInResult> {
  if (!isUuid(personId)) return { ok: false, code: "PERSON_NOT_FOUND" };
  if (!isActingRole(role)) return { ok: false, code: "UNKNOWN" };
  try {
    return await signInPerson(createAdminClient(), personId, role);
  } catch {
    return { ok: false, code: "UNKNOWN" };
  }
}

/** First run only: the roster is empty, this person becomes manager. */
export async function startFirstRun(displayName: string): Promise<SignInResult> {
  const name = normalizeDisplayName(displayName);
  if (!name) return { ok: false, code: "INVALID_NAME" };
  try {
    const admin = createAdminClient();

    // 1. Fast fail only; create_first_manager re-checks inside its locked transaction.
    const { data: roster, error: rosterError } = await admin.rpc("sign_in_roster");
    if (rosterError || !Array.isArray(roster)) return { ok: false, code: "UNKNOWN" };
    if (roster.length > 0) return { ok: false, code: "ROSTER_NOT_EMPTY" };

    // 2. The auth user (people.id must equal it).
    const personId = await createPersonAuthUser(admin);
    if (!personId) return { ok: false, code: "UNKNOWN" };

    // 3. The authoritative check + people insert.
    let rpcError: { message?: string | null } | null = null;
    try {
      const { data, error } = await admin.rpc("create_first_manager", {
        p_person_id: personId,
        p_display_name: name,
      });
      rpcError = error ?? (data ? null : { message: null });
    } catch {
      rpcError = { message: null };
    }
    if (rpcError) {
      const cleaned = await deleteAuthUserCreatedThisRequest(admin, personId);
      if (!cleaned) return { ok: false, code: "UNKNOWN" };
      const code = rpcErrorCode<SignInErrorCode>(rpcError, ["ROSTER_NOT_EMPTY", "INVALID_NAME"]);
      return { ok: false, code: code ?? "UNKNOWN" };
    }

    // 4. Sign that person in as manager.
    return await signInPerson(admin, personId, "manager");
  } catch {
    return { ok: false, code: "UNKNOWN" };
  }
}

/** Manager-only: add a test crew member (always crew). */
export async function addCrewMember(displayName: string): Promise<AddCrewResult> {
  try {
    // Server-side manager block (plan §2.4 layer 3): before anything else.
    const guard = await requireManager();
    if (!guard.ok) return { ok: false, code: "FORBIDDEN" };

    const name = normalizeDisplayName(displayName);
    if (!name) return { ok: false, code: "INVALID_NAME" };

    const admin = createAdminClient();
    const personId = await createPersonAuthUser(admin);
    if (!personId) return { ok: false, code: "UNKNOWN" };

    let rpcError: { message?: string | null } | null = null;
    let person: { id: string; display_name: string; initials: string; is_manager: boolean } | null = null;
    try {
      const { data, error } = await admin.rpc("add_crew_person", {
        p_person_id: personId,
        p_display_name: name,
        p_added_by: guard.session.personId,
      });
      person = data ?? null;
      rpcError = error ?? (person ? null : { message: null });
    } catch {
      rpcError = { message: null };
    }
    if (rpcError || !person) {
      const cleaned = await deleteAuthUserCreatedThisRequest(admin, personId);
      if (!cleaned) return { ok: false, code: "UNKNOWN" };
      const code = rpcErrorCode<AddCrewErrorCode>(rpcError, ["NAME_TAKEN", "FORBIDDEN", "INVALID_NAME"]);
      return { ok: false, code: code ?? "UNKNOWN" };
    }

    try {
      revalidatePath("/manager/crew");
    } catch {
      // Revalidation is best effort; the person was added.
    }
    return {
      ok: true,
      person: {
        id: person.id,
        displayName: person.display_name,
        initials: person.initials,
        isManager: person.is_manager,
      },
    };
  } catch {
    return { ok: false, code: "UNKNOWN" };
  }
}

/** Sign out of this session (this device only) and go to /sign-in. */
export async function signOut(): Promise<void> {
  if (supabasePublicEnv()) {
    try {
      await signOutLocal(await createTypedServerClient());
    } catch {
      // Still leave the app; proxy.ts sends a cookie-less request to /sign-in anyway.
    }
  }
  redirect("/sign-in");
}
