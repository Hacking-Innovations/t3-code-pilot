import { armCheckout, checkIn, openContext, PHONE, raceOutcome, sheetText, signIn } from "../lib/browser";
import { ALEX, JORDAN, SAM, type HolderName } from "../lib/people";
import { CheckError } from "../lib/report";
import { holderNameIn, roundIsOneWinner } from "../lib/race";
import { requireTool, type CheckCtx } from "../lib/state";

const ROUNDS = 5;
const NAMES = [ALEX, SAM, JORDAN];

/** 06 — Alex and Sam check out the same VF tool together, five times. One success per round, no holder name. */
export async function check06(ctx: CheckCtx): Promise<void> {
  const tool = requireTool(ctx);
  const alexCtx = await openContext(ctx.browser, ctx.baseUrl, PHONE);
  const samCtx = await openContext(ctx.browser, ctx.baseUrl, PHONE);
  const alex = await alexCtx.newPage();
  const sam = await samCtx.newPage();
  try {
    await signIn(alex, ALEX, "crew");
    await signIn(sam, SAM, "crew");

    for (let round = 1; round <= ROUNDS; round++) {
      const [alexButton, samButton] = await Promise.all([armCheckout(alex, tool.code), armCheckout(sam, tool.code)]);
      await Promise.all([alexButton.click(), samButton.click()]);
      const [alexResult, samResult] = await Promise.all([raceOutcome(alex, tool.code), raceOutcome(sam, tool.code)]);
      if (!roundIsOneWinner(alexResult, samResult)) {
        throw new CheckError(`Round ${round}: Alex ${alexResult}, Sam ${samResult}`);
      }

      const loser = alexResult === "lost" ? alex : sam;
      const sheet = await sheetText(loser);
      const named = holderNameIn(sheet, NAMES);
      if (named) throw new CheckError(`Round ${round}: the loser sheet names ${named}`);

      const winner: HolderName = alexResult === "success" ? ALEX : SAM;
      ctx.state.holder = winner;
      if (round < ROUNDS) {
        const winnerPage = winner === ALEX ? alex : sam;
        await checkIn(winnerPage, tool.code);
        ctx.state.holder = null;
      }
    }
  } finally {
    await alexCtx.close();
    await samCtx.close();
  }
}
