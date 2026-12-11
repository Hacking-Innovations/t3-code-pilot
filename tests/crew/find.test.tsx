import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { filterTools, groupTools, matchesLabel } from "@/components/crew/logic";
import { ToolList } from "@/components/crew/tool-list";
import { TOOLS } from "./fixtures";

vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

describe("search filtering", () => {
  it("blank query keeps every tool", () => {
    expect(filterTools(TOOLS, "   ")).toHaveLength(TOOLS.length);
  });

  it("matches name, case-insensitive (\"imp\" → 2 rows)", () => {
    const codes = filterTools(TOOLS, "IMP").map((t) => t.code);
    expect(codes).toEqual(["ID-08", "IW-12"]);
  });

  it("matches code, with or without the dash", () => {
    expect(filterTools(TOOLS, "iw-12").map((t) => t.code)).toEqual(["IW-12"]);
    expect(filterTools(TOOLS, "iw12").map((t) => t.code)).toEqual(["IW-12"]);
  });

  it("returns nothing for zzzz", () => {
    expect(filterTools(TOOLS, "zzzz")).toEqual([]);
  });

  it("groups available first, then out (with you first)", () => {
    const { available, out } = groupTools(TOOLS);
    expect(available.map((t) => t.code)).toEqual(["AG-02", "CS-11", "IW-12"]);
    expect(out.map((t) => t.status)).toEqual(["with_you", "checked_out", "checked_out"]);
  });

  it("labels matches", () => {
    expect(matchesLabel(2, " imp ")).toBe("2 matches for “imp”");
    expect(matchesLabel(1, "drill")).toBe("1 match for “drill”");
  });
});

describe("ToolList", () => {
  it("shows the no-match empty state, not a blank list", () => {
    const html = renderToStaticMarkup(<ToolList tools={[]} totalCount={6} query="jackhammer" />);
    expect(html).toContain("No tool matches “jackhammer”");
    expect(html).toContain("Clear search");
    expect(html).not.toContain('data-slot="tool-row"');
  });

  it("shows code, name and a status Badge on every matching row", () => {
    const html = renderToStaticMarkup(
      <ToolList tools={filterTools(TOOLS, "imp")} totalCount={TOOLS.length} query="imp" />,
    );
    expect(html).toContain("2 matches for “imp”");
    expect(html.match(/data-slot="tool-row"/g)).toHaveLength(2);
    expect(html).toContain("IW-12");
    expect(html).toContain("Available");
    expect(html).toContain("Checked out");
  });

  it("groups the pick list into Available and Out right now", () => {
    const html = renderToStaticMarkup(<ToolList tools={TOOLS} totalCount={TOOLS.length} query="" />);
    expect(html).toContain("Available · 3");
    expect(html).toContain("Out right now · 3");
    expect(html).toContain("With you");
  });

  it("never names a holder", () => {
    const html = renderToStaticMarkup(<ToolList tools={TOOLS} totalCount={TOOLS.length} query="" />);
    expect(html).not.toMatch(/Out with|Alex|Sam|Jordan/);
  });

  it("shows an empty state when there are no tools at all", () => {
    const html = renderToStaticMarkup(<ToolList tools={[]} totalCount={0} query="" />);
    expect(html).toContain("No tools yet");
  });
});
