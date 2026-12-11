import { DESKTOP, openContext, signIn, tableRowTexts } from "../lib/browser";
import { codesInText, rowIsDaysLate, sidebarBadgeCount } from "../lib/match";
import { NOT_OVERDUE } from "../lib/people";
import { CheckError } from "../lib/report";
import { requireTool, type CheckCtx } from "../lib/state";

/** 08 — Overdue is only past-due rows with "N days late", and the sidebar badge matches that list. */
export async function check08(ctx: CheckCtx): Promise<void> {
  const tool = requireTool(ctx);
  const context = await openContext(ctx.browser, ctx.baseUrl, DESKTOP);
  const page = await context.newPage();
  try {
    await signIn(page, "Jordan P.", "manager");
    const links = page.locator('[data-slot="sidebar"] a[href="/manager/overdue"]');
    const count = await links.count();
    let badgeText = "";
    let badgeIndex = -1;
    for (let i = 0; i < count; i++) {
      if (await links.nth(i).isVisible()) {
        badgeText = await links.nth(i).innerText();
        badgeIndex = i;
      }
    }
    if (badgeIndex < 0) throw new CheckError("The sidebar Overdue link is not visible");
    const badge = sidebarBadgeCount(badgeText);
    if (badge === null) throw new CheckError("The sidebar Overdue link has no count");

    await links.nth(badgeIndex).click();
    await page.waitForURL("**/manager/overdue");
    const rows = await tableRowTexts(page);
    if (rows.length !== badge) throw new CheckError(`Sidebar badge is ${badge} and the list has ${rows.length} rows`);
    if (rows.length === 0) throw new CheckError("The overdue list is empty");

    const absent = [...NOT_OVERDUE, tool.code];
    for (const row of rows) {
      if (!rowIsDaysLate(row)) throw new CheckError("An overdue row has no “N days late” label");
      const codes = codesInText(row);
      if (codes.some((code) => absent.includes(code))) {
        throw new CheckError(`Overdue lists ${codes.join(", ")}`);
      }
    }
  } finally {
    await context.close();
  }
}
