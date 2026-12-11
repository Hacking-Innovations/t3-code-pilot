/**
 * Hand-rolled Supabase fakes for the lib/auth tests. No network, no database.
 * Not a test file itself (vitest only runs *.test.ts(x)).
 */
import { vi } from "vitest";

export type Result<T = unknown> = { data: T; error: { message: string; code?: string } | null };

export const ok = <T>(data: T): Result<T> => ({ data, error: null });
export const fail = (message: string, code = "P0001"): Result<null> => ({ data: null, error: { message, code } });

/** An unsigned JWT-shaped string whose payload carries the given claims. */
export function fakeAccessToken(claims: Record<string, unknown>): string {
  const enc = (v: unknown) => Buffer.from(JSON.stringify(v)).toString("base64url");
  return `${enc({ alg: "ES256", typ: "JWT" })}.${enc(claims)}.c2lnbmF0dXJl`;
}

/** A `.from(table)` builder: select/eq chain to maybeSingle(); insert resolves directly. */
export function tableFake(opts: { row?: Result; insert?: Result | (() => Promise<Result>) } = {}) {
  const builder = {
    select: vi.fn(() => builder),
    eq: vi.fn(() => builder),
    maybeSingle: vi.fn(async () => opts.row ?? ok(null)),
    insert: vi.fn(async () => {
      const insert = opts.insert ?? ok(null);
      return typeof insert === "function" ? insert() : insert;
    }),
  };
  return builder;
}

export type TableFake = ReturnType<typeof tableFake>;

/** Cookie-bound (user session) client fake, i.e. what lib/supabase/server createClient() returns. */
export function userClientFake(opts: {
  claims?: Record<string, unknown> | null;
  people?: TableFake;
  rpc?: Record<string, Result>;
  verifyOtp?: Result<{ session: { access_token: string } | null; user: { id: string } | null }>;
} = {}) {
  const tables: Record<string, TableFake> = { people: opts.people ?? tableFake() };
  return {
    auth: {
      getClaims: vi.fn(async () => (opts.claims ? ok({ claims: opts.claims }) : ok(null))),
      verifyOtp: vi.fn(async () => opts.verifyOtp ?? fail("verify not stubbed")),
      signOut: vi.fn(async () => ({ error: null })),
    },
    from: vi.fn((table: string) => tables[table] ?? tableFake()),
    rpc: vi.fn(async (fn: string) => opts.rpc?.[fn] ?? fail(`rpc ${fn} not stubbed`)),
  };
}

export type UserClientFake = ReturnType<typeof userClientFake>;

/** Service-role client fake, i.e. what lib/supabase/admin createAdminClient() returns. */
export function adminClientFake(opts: {
  people?: TableFake;
  appSessions?: TableFake;
  rpc?: Record<string, Result>;
  email?: (id: string) => string | null;
  createUser?: (attrs: { id: string; email: string; email_confirm: boolean }) => Result<{ user: { id: string } | null }>;
  deleteUser?: Result<{ user: null }>;
} = {}) {
  const tables: Record<string, TableFake> = {
    people: opts.people ?? tableFake(),
    app_sessions: opts.appSessions ?? tableFake(),
  };
  const email = opts.email ?? ((id: string) => `${id}@people.invalid`);
  return {
    from: vi.fn((table: string) => tables[table] ?? tableFake()),
    rpc: vi.fn(async (fn: string, args?: unknown) => {
      void args;
      return opts.rpc?.[fn] ?? fail(`rpc ${fn} not stubbed`);
    }),
    auth: {
      admin: {
        getUserById: vi.fn(async (id: string) => {
          const e = email(id);
          return e ? ok({ user: { id, email: e } }) : fail("User not found", "404");
        }),
        generateLink: vi.fn(async (params: { type: string; email: string }) =>
          ok({ properties: { hashed_token: `hash-for-${params.email}` }, user: { id: "x" } }),
        ),
        createUser: vi.fn(async (attrs: { id: string; email: string; email_confirm: boolean }) =>
          opts.createUser ? opts.createUser(attrs) : ok({ user: { id: attrs.id } }),
        ),
        deleteUser: vi.fn(async (id: string) => {
          void id;
          return opts.deleteUser ?? ok({ user: null });
        }),
      },
    },
  };
}

export type AdminClientFake = ReturnType<typeof adminClientFake>;
