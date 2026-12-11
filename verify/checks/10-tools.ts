import {
  checkIn,
  confirmRetire,
  crewFindLacks,
  DESKTOP,
  expectRetireBlocked,
  expectTakenCode,
  managerShowsRetired,
  openContext,
  PHONE,
  signIn,
} from "../lib/browser";
import { ALEX, SAM, type HolderName } from "../lib/people";
import { CheckError } from "../lib/report";
import { requireTool, type CheckCtx } from "../lib/state";

/**
 * 10 — The VF tool was added in lowercase and showed Available.
 * A taken code says "already used by". Retire is blocked while it is out.
 * After check-in it retires, leaves crew Find, and stays on the manager list as Retired.
 */
export async function check10(ctx: CheckCtx): Promise<void> {
  const tool = requireTool(ctx);
  if (!tool.showedAvailable || !tool.savedUppercase) {
    throw new CheckError(`${tool.code} was not saved in uppercase as Available`);
  }

  const manager = await openContext(ctx.browser, ctx.baseUrl, DESKTOP);
  const managerPage = await manager.newPage();
  try {
    await signIn(managerPage, "Jordan P.", "manager");
    await expectTakenCode(managerPage, tool.code, tool.name);
    await expectRetireBlocked(managerPage, tool.code);
  } finally {
    await manager.close();
  }

  await checkInHolder(ctx, tool.code);

  const again = await openContext(ctx.browser, ctx.baseUrl, DESKTOP);
  const againPage = await again.newPage();
  try {
    await signIn(againPage, "Jordan P.", "manager");
    await confirmRetire(againPage, tool.code);
    await managerShowsRetired(againPage, tool.code);
  } finally {
    await again.close();
  }

  const find = await openContext(ctx.browser, ctx.baseUrl, PHONE);
  const findPage = await find.newPage();
  try {
    await signIn(findPage, ALEX, "crew");
    await crewFindLacks(findPage, tool.code);
  } finally {
    await find.close();
  }

  ctx.state.holder = null;
  ctx.state.retired = true;
}

async function checkInHolder(ctx: CheckCtx, code: string): Promise<void> {
  const order: HolderName[] = ctx.state.holder === SAM ? [SAM, ALEX] : [ALEX, SAM];
  for (const person of order) {
    const context = await openContext(ctx.browser, ctx.baseUrl, PHONE);
    const page = await context.newPage();
    try {
      await signIn(page, person, "crew");
      await page.goto("/my-tools");
      const card = page.locator("[data-slot=my-tool-card]").filter({ hasText: code });
      if ((await card.count()) === 0) continue;
      await checkIn(page, code);
      ctx.state.holder = null;
      return;
    } finally {
      await context.close();
    }
  }
  throw new CheckError(`${code} was not on Alex's or Sam's My tools to check in`);
}
