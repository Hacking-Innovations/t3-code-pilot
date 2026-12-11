import "server-only";
/**
 * Service-role Supabase client (Lane B, plan §2.5). SERVER ONLY.
 *
 * - The key comes from the server-only env var SUPABASE_SERVICE_ROLE_KEY.
 *   It is never a NEXT_PUBLIC_ variable and must never reach a client bundle
 *   (`import "server-only"` makes any client import a build error).
 * - Used only by lib/auth/** for: the sign-in person lookup, the one-time
 *   login link, the app_sessions insert, and the first-run / add-crew account
 *   paths (create_first_manager / add_crew_person are granted to service_role only).
 * - No session is persisted; every call builds a fresh, stateless client.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/db/types";

export function createAdminClient(): SupabaseClient<Database> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceRoleKey) {
    // No values in the message: never echo the key (or part of it).
    throw new Error("Supabase admin client is not configured (NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY).");
  }
  return createClient<Database>(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
