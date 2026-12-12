import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { checkinErrorCopy } from "@/components/crew/logic";
import { checkout, TODAY } from "./fixtures";

const rpc = vi.fn();
const getClaims = vi.fn();
const revalidatePath = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ rpc, auth: { getClaims } }),
}));
vi.mock("next/cache", () => ({ revalidatePath: (p: string) => revalidatePath(p) }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

const { checkinTool } = await import("@/lib/actions/checkin");

const ROW = {
  id: "c-1",
  tool_id: "t-iw",
  person_id: "p-alex",
  checked_out_at: "2026-11-30T18:00:00.000Z",
  due_on: "2026-12-02",
  checked_in_at: "2026-11-30T20:00:00.000Z",
};

beforeEach(() => {
  rpc.mockReset();
  revalidatePath.mockReset();
  getClaims.mockReset().mockResolvedValue({ data: { claims: { sub: "p-alex" } } });
});

describe("checkinTool()", () => {
  it("calls check_in_tool with the tool id and maps the row", async () => {
    rpc.mockResolvedValue({ data: ROW, error: null });
    const result = await checkinTool("t-iw");
    expect(rpc).toHaveBeenCalledWith("check_in_tool", { p_tool_id: "t-iw" });
    expect(result).toEqual({
      ok: true,
      checkout: {
        id: "c-1",
        toolId: "t-iw",
        personId: "p-alex",
        checkedOutAt: ROW.checked_out_at,
        dueOn: "2026-12-02",
        checkedInAt: ROW.checked_in_at,
      },
    });
    expect(revalidatePath).toHaveBeenCalledWith("/find");
    expect(revalidatePath).toHaveBeenCalledWith("/my-tools");
  });

  it("maps the database's NOT_YOURS to NOT_YOURS and revalidates nothing", async () => {
    rpc.mockResolvedValue({ data: null, error: { code: "P0001", message: "NOT_YOURS" } });
    expect(await checkinTool("t-cd")).toEqual({ ok: false, code: "NOT_YOURS" });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("finds NOT_YOURS in details/hint too", async () => {
    rpc.mockResolvedValue({ data: null, error: { code: "P0001", message: "raise", details: "NOT_YOURS" } });
    expect(await checkinTool("t-cd")).toEqual({ ok: false, code: "NOT_YOURS" });
  });

  it("returns NOT_SIGNED_IN without a session and never calls the RPC", async () => {
    getClaims.mockResolvedValue({ data: null });
    expect(await checkinTool("t-iw")).toEqual({ ok: false, code: "NOT_SIGNED_IN" });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("maps anything else to UNKNOWN and never throws", async () => {
    rpc.mockResolvedValue({ data: null, error: { code: "XX000", message: "boom" } });
    expect(await checkinTool("t-iw")).toEqual({ ok: false, code: "UNKNOWN" });
    rpc.mockRejectedValue(new Error("network"));
    expect(await checkinTool("t-iw")).toEqual({ ok: false, code: "UNKNOWN" });
    expect(await checkinTool("")).toEqual({ ok: false, code: "UNKNOWN" });
  });
});

describe("crew check-in", () => {
  it("uses a large full-width success button to open the dialog", async () => {
    const { CheckinDialog } = await import("@/components/crew/checkin-dialog");
    const html = renderToStaticMarkup(<CheckinDialog checkout={checkout()} today={TODAY} />);
    expect(html).toContain('aria-haspopup="dialog"');
    expect(html).toContain('data-variant="success"');
    expect(html).toContain("h-target-lg");
    expect(html).toContain("w-full");
    expect(html).toContain("Check in");
  });

  it("NOT_YOURS reads 'This tool isn't checked out to you' with Close, not Try again", () => {
    expect(checkinErrorCopy("NOT_YOURS")).toEqual({
      title: "This tool isn't checked out to you",
      description: "Only the person who has it can check it in. Nothing changed.",
      retry: false,
    });
  });

  it("CheckinPanel shows the NOT_YOURS Alert and a Close button", async () => {
    const { CheckinPanel } = await import("@/components/crew/checkin-dialog");
    const { Dialog } = await import("@/components/ui/dialog");
    const html = renderToStaticMarkup(
      <Dialog open>
        <CheckinPanel
          checkout={checkout({ toolCode: "IW-12", toolName: "Impact wrench", dueOn: "2026-12-02" })}
          today={TODAY}
          pending={false}
          online
          error="NOT_YOURS"
          onConfirm={() => {}}
        />
      </Dialog>,
    );
    expect(html).toContain("This tool isn&#x27;t checked out to you");
    expect(html).toContain("Close");
    expect(html).not.toContain("Yes, check it in");
  });

  it("CheckinPanel confirm state", async () => {
    const { CheckinPanel } = await import("@/components/crew/checkin-dialog");
    const { Dialog } = await import("@/components/ui/dialog");
    const html = renderToStaticMarkup(
      <Dialog open>
        <CheckinPanel
          checkout={checkout({ toolCode: "IW-12", toolName: "Impact wrench", dueOn: "2026-12-02" })}
          today={TODAY}
          pending={false}
          online
          error={null}
          onConfirm={() => {}}
        />
      </Dialog>,
    );
    expect(html).toContain("Yes, check it in");
    expect(html).toMatch(/<button[^>]*data-variant="success"[^>]*>.*?Yes, check it in<\/button>/);
    expect(html).toContain("Cancel");
    expect(html).toContain("due Wed Dec 2");
  });
});
