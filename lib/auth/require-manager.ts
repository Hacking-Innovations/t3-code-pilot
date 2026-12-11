import "server-only";
/**
 * SCAFFOLD STUB — owned by Lane B after the fork (plan §2.4 layer 2).
 *
 * Every manager page.tsx and manager server action calls this BEFORE any
 * data query. Lane B hardens it (acting role from my_acting_role()).
 */
import type { Session } from "@/lib/contracts";
import { getSession } from "./session";

export type RequireManagerResult = { ok: true; session: Session } | { ok: false };

export async function requireManager(): Promise<RequireManagerResult> {
  const session = await getSession();
  if (!session || session.actingRole !== "manager") return { ok: false };
  return { ok: true, session };
}
