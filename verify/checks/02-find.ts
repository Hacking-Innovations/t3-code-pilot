import { rowMatchesQuery } from "../lib/match";
import { CheckError } from "../lib/report";
import { openContext, PHONE, readFindRows, searchFind, signIn } from "../lib/browser";
import type { CheckCtx } from "../lib/state";

/** 02 — "imp" matches only, each row has code, name and a status Badge; "zzzz" is empty; OM-01 is absent. */
export async function check02(ctx: CheckCtx): Promise<void> {
  const context = await openContext(ctx.browser, ctx.baseUrl, PHONE);
  const page = await context.newPage();
  try {
    await signIn(page, "Alex R.", "crew");
    await page.locator("[data-slot=tool-row]").first().waitFor();

    const all = await readFindRows(page);
    if (all.some((row) => row.code === "OM-01")) throw new CheckError("OM-01 is listed on Find");

    await searchFind(page, "imp");
    await page.getByText(/match(?:es)? for/i).waitFor();
    const matches = await readFindRows(page);
    if (matches.length === 0) throw new CheckError('Typing "imp" showed no rows');
    for (const row of matches) {
      if (!row.code || !row.name || !row.status) throw new CheckError("A match is missing a code, name, or status Badge");
      if (!rowMatchesQuery(row, "imp")) throw new CheckError(`${row.code} ${row.name} does not match "imp"`);
      if (row.code === "OM-01") throw new CheckError("OM-01 is listed for imp");
    }

    await searchFind(page, "zzzz");
    await page.getByText(/No tool matches/).waitFor();
    const empty = await readFindRows(page);
    if (empty.length !== 0) throw new CheckError('"zzzz" still listed tools');
  } finally {
    await context.close();
  }
}
