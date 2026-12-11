import { DESKTOP, openContext, signIn } from "../lib/browser";
import { historyMarkers, isNewestFirst, stampToTime } from "../lib/history";
import { CheckError } from "../lib/report";
import type { CheckCtx } from "../lib/state";

/** 09 — PT-04 history is newest-first and includes "Out now" and "Added to tools". */
export async function check09(ctx: CheckCtx): Promise<void> {
  const context = await openContext(ctx.browser, ctx.baseUrl, DESKTOP);
  const page = await context.newPage();
  try {
    await signIn(page, "Jordan P.", "manager");
    await page.goto("/manager/tools");
    await page.getByLabel("Search tool name or code").fill("PT-04");
    await page.getByRole("link", { name: "History of PT-04" }).click();
    await page.waitForURL("**/history");

    const items = page.locator('ol[aria-label="History, newest first"] > li');
    await items.first().waitFor();
    const count = await items.count();
    const texts: string[] = [];
    for (let i = 0; i < count; i++) texts.push(await items.nth(i).innerText());
    const whole = texts.join("\n");
    const markers = historyMarkers(whole);
    if (!markers.outNow) throw new CheckError('PT-04 history has no "Out now"');
    if (!markers.added) throw new CheckError('PT-04 history has no "Added to tools"');

    const now = new Date();
    const times = texts.map((text) => stampToTime(text, now));
    if (times.some((time) => time === null)) throw new CheckError("A history line has no yard timestamp");
    if (!isNewestFirst(times as number[])) throw new CheckError("PT-04 history is not in time order");
  } finally {
    await context.close();
  }
}
