import "server-only";
/**
 * Server-side manager block (Lane B, plan §2.4 layers 2 and 3).
 *
 * Every manager page.tsx and every manager server action calls this BEFORE any
 * data query. `ok` only when the session's acting role is 'manager', which
 * getSession() takes from the database (my_acting_role(): people.is_manager AND
 * an app_sessions row for this JWT's session_id with acting_role 'manager').
 * A manager signed in as crew gets { ok:false }. The database (RLS, grants,
 * is_manager() in the views) is the backstop either way.
 */
import type { Session } from "@/lib/contracts";
import { getSession } from "./session";

export type RequireManagerResult = { ok: true; session: Session } | { ok: false };

export async function requireManager(): Promise<RequireManagerResult> {
  try {
    const session = await getSession();
    if (!session || session.actingRole !== "manager") return { ok: false };
    return { ok: true, session };
  } catch {
    return { ok: false };
  }
}
