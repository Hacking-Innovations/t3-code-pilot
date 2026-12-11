import { fitsWidth } from "../lib/match";
import { CheckError } from "../lib/report";
import { openContext, PHONE, rolePill, signIn, submitWithoutName, viewportFit } from "../lib/browser";
import type { CheckCtx } from "../lib/state";

/** 01 — phone sign-in, role pill, no sideways scroll, and the empty-name alert. */
export async function check01(ctx: CheckCtx): Promise<void> {
  const context = await openContext(ctx.browser, ctx.baseUrl, PHONE);
  const page = await context.newPage();
  try {
    await submitWithoutName(page);
    const alert = page.getByRole("alert").filter({ hasText: "Pick your name" });
    if (!(await alert.isVisible())) throw new CheckError('A bad pick did not show the "Pick your name" Alert');

    await signIn(page, "Alex R.", "crew");
    if (!page.url().includes("/find")) throw new CheckError(`Landed on ${page.url()} instead of /find`);

    await page.locator("[data-slot=tool-row]").first().waitFor();
    await page.evaluate(() => document.fonts.ready);
    const pill = await rolePill(page);
    if (pill.text !== "Crew member" || pill.role !== "crew") {
      throw new CheckError(`Role pill is "${pill.text}" (${pill.role ?? "none"})`);
    }

    const fit = await viewportFit(page);
    if (!fitsWidth(fit.scrollWidth, fit.innerWidth)) {
      throw new CheckError(`scrollWidth ${fit.scrollWidth} is wider than innerWidth ${fit.innerWidth}`);
    }
  } finally {
    await context.close();
  }
}
