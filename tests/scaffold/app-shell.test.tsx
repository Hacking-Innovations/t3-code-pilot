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
    expect(html.includes('href="/manager/top-tools"')).toBe(actingRole === "manager");
  });

  it("desktop nav: hover is a faint tint, the active item stays the solid yellow fill", () => {
    const html = renderToStaticMarkup(
      <AppShell session={{ personId: "p-alex", displayName: "Alex R.", initials: "AR", actingRole: "manager" }}>
        <p>page</p>
      </AppShell>,
    );
    const buttons = [...html.matchAll(/<a[^>]*data-sidebar="menu-button"[^>]*>/g)].map((m) => m[0]);
    expect(buttons.length).toBeGreaterThan(2);
    const classes = (tag: string) => tag.match(/class="([^"]*)"/)![1].split(" ");
    for (const tag of buttons) {
      const c = classes(tag);
      // The stock solid hover/press fill is gone; hover/press are tints of the token.
      expect(c).not.toContain("hover:bg-sidebar-accent");
      expect(c).not.toContain("active:bg-sidebar-accent");
      expect(c).toContain("hover:bg-sidebar-primary/15");
      expect(c).toContain("hover:text-sidebar-foreground");
      // Active: solid fill, ink text and bold, kept on hover.
      expect(c).toEqual(
        expect.arrayContaining([
          "data-active:bg-sidebar-primary",
          "data-active:text-sidebar-primary-foreground",
          "data-active:font-bold",
          "data-active:hover:bg-sidebar-primary",
        ]),
      );
      expect(c).not.toContain("data-active:font-medium");
    }
    const active = buttons.filter((t) => t.includes('data-active="true"'));
    expect(active).toHaveLength(1);
    expect(active[0]).toContain('href="/find"');
    expect(active[0]).toContain('aria-current="page"');
  });
});
