import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const rpc = vi.fn();
const chain = {
  select: vi.fn(() => chain),
  eq: vi.fn(() => chain),
  is: vi.fn(() => chain),
  order: vi.fn(),
};
const from = vi.fn(() => chain);
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ rpc, from }) }));

const { getCrewTools, getMyCheckouts, toToolListItems } = await import("@/lib/queries/crew");

beforeEach(() => {
  vi.clearAllMocks();
});

describe("getCrewTools()", () => {
  it("calls crew_tools and sorts by name", async () => {
    rpc.mockResolvedValue({
      data: [
        { id: "2", code: "IW-12", name: "Impact wrench", status: "available" },
        { id: "1", code: "AG-02", name: "Angle grinder", status: "with_you" },
      ],
      error: null,
    });
    const result = await getCrewTools();
    expect(rpc).toHaveBeenCalledWith("crew_tools", { q: "" });
    expect(result.ok && result.data.map((t) => t.code)).toEqual(["AG-02", "IW-12"]);
  });

  it("returns ok:false on an error, never throws", async () => {
    rpc.mockResolvedValue({ data: null, error: { message: "nope" } });
    expect(await getCrewTools()).toEqual({ ok: false });
    rpc.mockRejectedValue(new Error("down"));
    expect(await getCrewTools()).toEqual({ ok: false });
  });

  it("never reads an unknown status as available", () => {
    expect(toToolListItems([{ id: "1", code: "X-1", name: "X", status: "weird" }])[0].status).toBe("checked_out");
  });
});

describe("getMyCheckouts()", () => {
  it("reads only the caller's open rows, oldest due first", async () => {
    chain.order.mockResolvedValue({
      data: [
        { id: "b", tool_id: "t2", checked_out_at: "x", due_on: "2026-12-02", tools: { code: "IW-12", name: "Impact wrench" } },
        { id: "a", tool_id: "t1", checked_out_at: "x", due_on: "2026-11-27", tools: [{ code: "CD-07", name: "Cordless drill" }] },
      ],
      error: null,
    });
    const result = await getMyCheckouts("p-alex");
    expect(from).toHaveBeenCalledWith("checkouts");
    expect(chain.eq).toHaveBeenCalledWith("person_id", "p-alex");
    expect(chain.is).toHaveBeenCalledWith("checked_in_at", null);
    expect(result.ok && result.data.map((c) => c.toolCode)).toEqual(["CD-07", "IW-12"]);
  });
});
