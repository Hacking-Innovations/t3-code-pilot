/**
 * Shared vi.mock wiring for tests/auth. Import this module FIRST in each test file
 * (vi.mock calls inside an imported module are hoisted for that module too).
 */
import { vi } from "vitest";
import type { AdminClientFake, UserClientFake } from "./fakes";

// Read lazily by the mock factories below (they run when the mocked module is first imported).
export const clients: { user: unknown; admin: unknown } = { user: null, admin: null };

export function setClients(user: UserClientFake, admin?: AdminClientFake) {
  clients.user = user;
  clients.admin = admin ?? null;
}

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/config", () => ({
  supabasePublicEnv: () => ({ url: "http://127.0.0.1:54321", anonKey: "test-anon" }),
  requireSupabasePublicEnv: () => ({ url: "http://127.0.0.1:54321", anonKey: "test-anon" }),
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => clients.user,
}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => {
    if (!clients.admin) throw new Error("admin client used unexpectedly");
    return clients.admin;
  },
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw Object.assign(new Error("NEXT_REDIRECT"), { digest: `NEXT_REDIRECT;push;${url};307;` });
  }),
  usePathname: () => "/find",
}));
