import { DESKTOP, openContext, signIn, tableRowTexts } from "../lib/browser";
import { codesFromRows, onlyPersonRows, sameCodeSet } from "../lib/match";
import { NOT_OVERDUE, SEED_OPEN, SEED_OVERDUE } from "../lib/people";
import { CheckError } from "../lib/report";
import { requireTool, type CheckCtx } from "../lib/state";

/** 07 — Jordan (manager): 5 open seed rows plus the VF row, overdue ones badged, "sam" is only Sam. */
export async function check07(ctx: CheckCtx): Promise<void> {
  const tool = requireTool(ctx);
  const context = await openContext(ctx.browser, ctx.baseUrl, DESKTOP);
  const page = await context.newPage();
  try {
    await signIn(page, "Jordan P.", "manager");
    await page.locator("table tbody tr").first().waitFor();
    const rows = await tableRowTexts(page);
    const codes = codesFromRows(rows);
    const expected = [...SEED_OPEN, tool.code];
    if (!sameCodeSet(codes, expected)) {
      throw new CheckError(`Who has what codes are ${codes.join(", ") || "(none)"}`);
    }
    for (const code of SEED_OVERDUE) {
      const row = rows.find((text) => text.includes(code));
      if (!row || !/overdue/i.test(row)) throw new CheckError(`${code} is not badged Overdue`);
    }
    for (const code of NOT_OVERDUE) {
      const row = rows.find((text) => text.includes(code));
      if (row && /overdue/i.test(row)) throw new CheckError(`${code} is badged Overdue`);
    }

    await page.getByRole("searchbox", { name: "Search by tool or crew name" }).fill("sam");
    await page.getByText(/filtered by/i).waitFor();
    const filtered = await tableRowTexts(page);
    if (!onlyPersonRows(filtered, "Sam K.", ["Alex R.", "Jordan P."])) {
      throw new CheckError('The "sam" filter is not limited to Sam');
    }
  } finally {
    await context.close();
  }
}
