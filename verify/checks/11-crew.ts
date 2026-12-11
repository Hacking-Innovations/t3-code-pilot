import { DESKTOP, openContext, signIn } from "../lib/browser";
import { ALEX, JORDAN, SAM } from "../lib/people";
import { CheckError } from "../lib/report";
import type { CheckCtx } from "../lib/state";

/** 11 — Crew lists the 3 demo people. Jordan is Manager + Crew member. No add, edit, or remove controls. */
export async function check11(ctx: CheckCtx): Promise<void> {
  const context = await openContext(ctx.browser, ctx.baseUrl, DESKTOP);
  const page = await context.newPage();
  try {
    await signIn(page, JORDAN, "manager");
    await page.goto("/manager/crew");
    const rows = page.locator("table tbody tr");
    await rows.first().waitFor();
    if ((await rows.count()) !== 3) throw new CheckError(`Crew table has ${await rows.count()} rows`);

    const text = await page.locator("#main").innerText();
    for (const name of [ALEX, SAM, JORDAN]) {
      if (!text.includes(name)) throw new CheckError(`Crew list is missing ${name}`);
    }
    const jordan = await rows.filter({ hasText: JORDAN }).first().textContent();
    if (!jordan?.includes("Manager + Crew member")) {
      throw new CheckError("Jordan is not marked Manager + Crew member");
    }

    const controls = page.locator("#main").getByRole("button", { name: /^(add|edit|remove)\b/i });
    const links = page.locator("#main").getByRole("link", { name: /^(add|edit|remove)\b/i });
    if ((await controls.count()) > 0 || (await links.count()) > 0) {
      throw new CheckError("The crew list has an add, edit, or remove control");
    }
  } finally {
    await context.close();
  }
}
