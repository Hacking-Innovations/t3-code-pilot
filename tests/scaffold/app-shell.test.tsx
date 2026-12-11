import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  usePathname: () => "/find",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
}));
vi.mock("@/lib/auth/actions", () => ({ signOut: vi.fn() }));

const { AppShell } = await import("@/components/shell");

describe("AppShell landmarks", () => {
  it.each(["crew", "manager"] as const)("renders exactly one <main> (id=main) as %s", (actingRole) => {
    const html = renderToStaticMarkup(
      <AppShell
        session={{ personId: "p-alex", displayName: "Alex R.", initials: "AR", actingRole }}
        counts={{ myTools: 1, overdue: 2 }}
      >
        <p>page</p>
      </AppShell>,
    );
    expect(html.match(/<main\b/g)).toHaveLength(1);
    expect(html).toMatch(/<main id="main"/);
    expect(html).toMatch(/<div data-slot="sidebar-inset"/);
  });
});
