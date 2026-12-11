import { checkoutButton, openAvailable, openContext, PHONE, pickEnabledDay, provisionTool, signIn, submitCheckout } from "../lib/browser";
import { CheckError } from "../lib/report";
import type { CheckCtx } from "../lib/state";

/** 03 — Check out stays disabled until a date is picked, then the VF tool shows in My tools with that date. */
export async function check03(ctx: CheckCtx): Promise<void> {
  if (!ctx.state.add) ctx.state.add = await provisionTool(ctx);
  const tool = ctx.state.add;
  const context = await openContext(ctx.browser, ctx.baseUrl, PHONE);
  const page = await context.newPage();
  try {
    await signIn(page, "Alex R.", "crew");
    await openAvailable(page, tool.code);
    const before = checkoutButton(page);
    if (!(await before.isDisabled())) throw new CheckError("Check out was enabled before a date was picked");

    const due = await pickEnabledDay(page);
    await submitCheckout(page, tool.code);
    const card = page.locator("[data-slot=my-tool-card]").filter({ hasText: tool.code });
    await card.waitFor();
    const text = await card.innerText();
    if (!text.includes(due)) throw new CheckError(`My tools did not show the due date (${due})`);
    ctx.state.holder = "Alex R.";
  } finally {
    await context.close();
  }
}
