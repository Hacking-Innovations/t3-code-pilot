"use client";
/** Browser Supabase client (anon key + the user's session cookie). Owned by the scaffold. */
import { createBrowserClient } from "@supabase/ssr";
import { requireSupabasePublicEnv } from "./env";

export function createClient() {
  const { url, anonKey } = requireSupabasePublicEnv();
  return createBrowserClient(url, anonKey);
}
