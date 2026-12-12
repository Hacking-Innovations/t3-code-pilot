/**
 * Story 12 on every manager route: requireManager() runs before any data query.
 * Uses the REAL lib/auth getSession()/requireManager(); only the Supabase
 * session client is faked (my_acting_role() decides the role).
 */
import { renderToStaticMarkup } from "react-dom/server";
import type { ReactElement, ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { JORDAN, SAM, TOOL, createFakeSupabase, demoTables } from "./fake-supabase";

const state = vi.hoisted(() => ({ client: null as unknown }));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/headers", () => ({ cookies: vi.fn(async () => ({ getAll: () => [], set: () => {} })) }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/manager/who-has-what",
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn(), replace: vi.fn() }),
  redirect: vi.fn(() => {
    throw new Error("NEXT_REDIRECT");
  }),
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
}));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn(async () => state.client) }));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: vi.fn(() => {
    throw new Error("manager pages must never use the service-role client");
  }),
}));
// Spy on every manager query while keeping the real implementation.
vi.mock("@/lib/queries/manager", async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return Object.fromEntries(
    Object.entries(actual).map(([key, value]) => [
      key,
      typeof value === "function" ? vi.fn(value as (...args: unknown[]) => unknown) : value,
    ]),
  );
});

import ManagerLayout from "@/app/(app)/manager/layout";
import CrewPage from "@/app/(app)/manager/crew/page";
import OverduePage from "@/app/(app)/manager/overdue/page";
import PeopleNewPage from "@/app/(app)/manager/people/new/page";
import ToolHistoryPage from "@/app/(app)/manager/tools/[id]/history/page";
import ToolsPage from "@/app/(app)/manager/tools/page";
import TopToolsPage from "@/app/(app)/manager/top-tools/page";
import WhoHasWhatPage from "@/app/(app)/manager/who-has-what/page";
import * as queries from "@/lib/queries/manager";

type AnyPage = (props: never) => Promise<ReactElement> | ReactElement;

const pageProps = {
  params: Promise.resolve({ id: TOOL.PT04 }),
  searchParams: Promise.resolve({}),
};

const pages: { name: string; page: AnyPage; title: string }[] = [
  { name: "who-has-what", page: WhoHasWhatPage as AnyPage, title: "Who has what" },
  { name: "overdue", page: OverduePage as AnyPage, title: "Overdue" },
  { name: "tools", page: ToolsPage as AnyPage, title: "Tools" },
  { name: "top-tools", page: TopToolsPage as AnyPage, title: "Top tools this month" },
  { name: "tools/[id]/history", page: ToolHistoryPage as AnyPage, title: "Tool history" },
  { name: "crew", page: CrewPage as AnyPage, title: "Crew" },
  { name: "people/new", page: PeopleNewPage as AnyPage, title: "Add a test crew member" },
];

async function render(page: AnyPage, props: unknown = pageProps): Promise<string> {
  const element = await (page as (p: unknown) => Promise<ReactElement>)(props);
  return renderToStaticMarkup(element);
}

function queryCallCount(): number {
  return Object.values(queries as Record<string, unknown>).reduce<number>(
    (sum, value) => sum + (vi.isMockFunction(value) ? value.mock.calls.length : 0),
    0,
  );
}

function useSession(sub: string | null, actingRole: "crew" | "manager") {
  const fake = createFakeSupabase({ sub, actingRole, tables: demoTables() });
  state.client = fake.client;
  return fake.calls;
}

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://fake.supabase.test");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "fake-anon-key");
  vi.clearAllMocks();
});

afterEach(() => {
  vi.unstubAllEnvs();
});

const blockedSessions = [
  { label: "a crew member", sub: SAM },
  { label: "a manager signed in as crew (crew-only session)", sub: JORDAN },
  { label: "a signed-out request", sub: null },
];

describe.each(blockedSessions)("manager routes for $label", ({ sub }) => {
  it.each(pages)("$name shows NoAccess and runs no manager query", async ({ page, title }) => {
    const calls = useSession(sub, "crew");
    const html = await render(page);

    expect(html).toContain("This page is for managers");
    expect(html).not.toContain(`>${title}</h1>`);
    expect(queryCallCount()).toBe(0);
    expect(calls.from.filter((table) => table.startsWith("v_"))).toEqual([]);
    expect(calls.rpc).not.toContain("yard_today");
    // No manager data leaked into the markup.
    for (const leak of ["Alex R.", "Sam K.", "Cordless drill", "Pipe threader"]) {
      expect(html).not.toContain(leak);
    }
  });

  it("the manager layout (second guard) also shows NoAccess", async () => {
    useSession(sub, "crew");
    const html = await render(ManagerLayout as AnyPage, {
      children: "SECRET CHILD" as ReactNode,
      params: Promise.resolve({}),
    });
    expect(html).toContain("This page is for managers");
    expect(html).not.toContain("SECRET CHILD");
  });
});

describe("manager routes for a manager session", () => {
  it.each(pages)("$name renders its title", async ({ name, page, title }) => {
    useSession(JORDAN, "manager");
    const html = await render(page);
    expect(html).not.toContain("This page is for managers");
    expect(html).toContain(title);
    // Proves the query spies are live (people/new loads no data).
    if (name !== "people/new") expect(queryCallCount()).toBeGreaterThan(0);
  });

  it("the manager layout renders its children", async () => {
    useSession(JORDAN, "manager");
    const html = await render(ManagerLayout as AnyPage, { children: "MANAGER CHILD", params: Promise.resolve({}) });
    expect(html).toContain("MANAGER CHILD");
  });
});
