import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  session: null as null | { personId: string; actingRole: "crew" | "manager" },
  mine: vi.fn(),
  overdue: vi.fn(),
}));

vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/lib/auth/session", () => ({ getSession: async () => h.session }));
vi.mock("@/lib/queries/crew", () => ({ getMyCheckouts: h.mine }));
vi.mock("@/lib/queries/manager", () => ({ getOverdueCount: h.overdue }));
vi.mock("@/components/shell", () => ({
  AppShell: () => null,
}));

const { default: AppLayout } = await import("@/app/(app)/layout");

async function counts() {
  const el = (await AppLayout({ children: null } as never)) as { props: { counts: unknown } };
  return el.props.counts;
}

beforeEach(() => {
  h.mine.mockReset();
  h.overdue.mockReset();
});

describe("app layout nav counts", () => {
  it("crew: My tools count, no overdue query", async () => {
    h.session = { personId: "p-alex", actingRole: "crew" };
    h.mine.mockResolvedValue({ ok: true, data: [{}, {}] });
    expect(await counts()).toEqual({ myTools: 2, overdue: undefined });
    expect(h.overdue).not.toHaveBeenCalled();
  });

  it("manager: both counts", async () => {
    h.session = { personId: "p-jordan", actingRole: "manager" };
    h.mine.mockResolvedValue({ ok: true, data: [] });
    h.overdue.mockResolvedValue(3);
    expect(await counts()).toEqual({ myTools: 0, overdue: 3 });
  });

  it("a failing count is left undefined and the layout still renders", async () => {
    h.session = { personId: "p-jordan", actingRole: "manager" };
    h.mine.mockResolvedValue({ ok: false });
    h.overdue.mockRejectedValue(new Error("db down"));
    expect(await counts()).toEqual({ myTools: undefined, overdue: undefined });
    h.mine.mockRejectedValue(new Error("db down"));
    expect(await counts()).toEqual({ myTools: undefined, overdue: undefined });
  });
});
