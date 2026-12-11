import { emptyStateText, openContext, PHONE, readMyTools, signIn } from "../lib/browser";
import { emptyMyToolsOk, NOTHING_CHECKED_OUT, unexpectedCodes } from "../lib/match";
import { CheckError } from "../lib/report";
import { requireTool, type CheckCtx } from "../lib/state";

/**
 * 04 — My tools is only Alex's (CD-07 overdue, plus the VF tool).
 * The "Nothing checked out" copy is asserted when the list is empty.
 * The demo seed has no such person; see README.
 */
export async function check04(ctx: CheckCtx): Promise<void> {
  const tool = requireTool(ctx);
  const context = await openContext(ctx.browser, ctx.baseUrl, PHONE);
  const page = await context.newPage();
  try {
    await signIn(page, "Alex R.", "crew");
    const cards = await readMyTools(page);
    const codes = cards.map((card) => card.code);
    const extra = unexpectedCodes(codes, ["CD-07", tool.code]);
    if (extra.length > 0) throw new CheckError(`My tools lists ${extra.join(", ")}`);
    if (!codes.includes("CD-07")) throw new CheckError("CD-07 is not on My tools");
    if (!codes.includes(tool.code)) throw new CheckError(`${tool.code} is not on My tools`);

    const cd07 = cards.find((card) => card.code === "CD-07");
    if (!cd07 || !/overdue/i.test(cd07.badge)) throw new CheckError('CD-07 has no "Overdue" Badge');

    const emptyText = cards.length === 0 ? await emptyStateText(page) : null;
    const empty = emptyMyToolsOk(cards.length, emptyText);
    if (!empty.ok) throw new CheckError(`Empty My tools did not show "${NOTHING_CHECKED_OUT}"`);
  } finally {
    await context.close();
  }
}
