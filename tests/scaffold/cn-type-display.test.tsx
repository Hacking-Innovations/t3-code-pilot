import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Dialog, DialogTitle } from "@/components/ui/dialog";
import { Sheet, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

/** The class attribute of the first element with data-slot={slot}. */
function classOf(html: string, slot: string): string[] {
  const tag = html.match(new RegExp(`<[^>]*data-slot="${slot}"[^>]*>`))?.[0] ?? "";
  return (tag.match(/class="([^"]*)"/)?.[1] ?? "").split(/\s+/);
}

describe("cn() knows the type-display-* utilities", () => {
  it.each(["type-display-3xl", "type-display-2xl", "type-display-xl"])("%s overrides text-base font-medium", (display) => {
    expect(cn("text-base font-medium", display)).toBe(display);
    expect(cn("font-heading text-base leading-none font-medium", display, "pr-12")).toBe(`${display} pr-12`);
  });

  it("leaves unrelated classes and plain Tailwind merging alone", () => {
    expect(cn("text-base font-medium text-foreground", "type-display-2xl")).toBe("text-foreground type-display-2xl");
    expect(cn("text-base", "text-lg")).toBe("text-lg");
    expect(cn("px-2 py-1", "p-3")).toBe("p-3");
  });
});

describe("Dialog and Sheet titles", () => {
  it.each([
    ["DialogTitle", "dialog-title", "type-display-xl"],
    ["DialogTitle", "dialog-title", "type-display-2xl"],
    ["SheetTitle", "sheet-title", "type-display-2xl"],
  ] as const)("%s with %s drops text-base and font-medium", (which, slot, display) => {
    const title =
      which === "DialogTitle" ? (
        <Dialog>
          <DialogTitle className={display}>Add a tool</DialogTitle>
        </Dialog>
      ) : (
        <Sheet>
          <SheetTitle className={`${display} pr-12`}>Check out</SheetTitle>
        </Sheet>
      );
    const classes = classOf(renderToStaticMarkup(title), slot);
    expect(classes).toContain(display);
    expect(classes).not.toContain("text-base");
    expect(classes).not.toContain("font-medium");
    expect(classes).not.toContain("font-heading");
  });

  it("a title without a display class keeps text-base", () => {
    const html = renderToStaticMarkup(
      <Dialog>
        <DialogTitle>Search</DialogTitle>
      </Dialog>,
    );
    expect(classOf(html, "dialog-title")).toEqual(expect.arrayContaining(["text-base", "font-medium"]));
  });
});
