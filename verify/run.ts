import { liveRefusalMessage, unknownEnvMessage } from "./lib/banner";
import { checkIn, confirmRetire, DESKTOP, launchBrowser, openContext, PHONE, readBanner, signIn } from "./lib/browser";
import { helpText, normalizeBaseUrl, parseArgs } from "./lib/args";
import { readRuntimeEnv } from "./lib/env";
import { CheckError, formatCheck, redact } from "./lib/report";
import { createState, type CheckCtx } from "./lib/state";
import { check01 } from "./checks/01-sign-in";
import { check02 } from "./checks/02-find";
import { check03 } from "./checks/03-checkout";
import { check04 } from "./checks/04-my-tools";
import { check05 } from "./checks/05-checkin";
import { check06 } from "./checks/06-race";
import { check07 } from "./checks/07-who-has-what";
import { check08 } from "./checks/08-overdue";
import { check09 } from "./checks/09-history";
import { check10 } from "./checks/10-tools";
import { check11 } from "./checks/11-crew";
import { check12 } from "./checks/12-access";
import { ALEX, SAM, type HolderName } from "./lib/people";

const CHECKS: { n: number; name: string; run: (ctx: CheckCtx) => Promise<void> }[] = [
  { n: 1, name: "sign-in", run: check01 },
  { n: 2, name: "find", run: check02 },
  { n: 3, name: "checkout", run: check03 },
  { n: 4, name: "my tools", run: check04 },
  { n: 5, name: "check-in", run: check05 },
  { n: 6, name: "race", run: check06 },
  { n: 7, name: "who has what", run: check07 },
  { n: 8, name: "overdue", run: check08 },
  { n: 9, name: "history", run: check09 },
  { n: 10, name: "tools", run: check10 },
  { n: 11, name: "crew", run: check11 },
  { n: 12, name: "access", run: check12 },
];

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log(helpText());
    return;
  }
  if (!args.baseUrl) throw new Error("Pass --base-url <preview-url>. Use --help for usage.");

  const baseUrl = normalizeBaseUrl(args.baseUrl);
  const env = readRuntimeEnv(process.env);
  const secrets = [env.serviceRoleKey, env.anonKey];
  const browser = await launchBrowser();
  const state = createState();
  const ctx: CheckCtx = { browser, baseUrl, env, state };
  let failed = 0;

  try {
    const bannerPage = await (await openContext(browser, baseUrl, PHONE)).newPage();
    const bannerContext = bannerPage.context();
    let reported: Awaited<ReturnType<typeof readBanner>>;
    try {
      reported = await readBanner(bannerPage);
    } finally {
      await bannerContext.close();
    }
    if (reported === "live") {
      console.error(liveRefusalMessage());
      process.exitCode = 1;
      return;
    }
    if (reported !== "demo") {
      console.error(unknownEnvMessage());
      process.exitCode = 1;
      return;
    }

    for (const check of CHECKS) {
      try {
        await check.run(ctx);
        console.log(formatCheck(check.n, check.name, true));
      } catch (error) {
        failed += 1;
        const message = error instanceof Error ? error.message : "failed";
        console.log(formatCheck(check.n, check.name, false, redact(message, secrets)));
      }
    }

    const cleanup = await retireLeftover(ctx);
    if (cleanup) {
      failed += 1;
      console.log(`FAIL cleanup — ${redact(cleanup, secrets)}`);
    }
  } finally {
    await browser.close();
  }

  if (failed > 0) process.exitCode = 1;
}

/** Check the VF tool back in and retire it if check 10 did not. */
async function retireLeftover(ctx: CheckCtx): Promise<string | null> {
  if (!ctx.state.add || ctx.state.retired) return null;
  const code = ctx.state.add.code;
  try {
    const people: readonly (HolderName | null)[] = [ctx.state.holder, ALEX, SAM];
    for (const person of people) {
      if (!person) continue;
      const context = await openContext(ctx.browser, ctx.baseUrl, PHONE);
      const page = await context.newPage();
      try {
        await signIn(page, person, "crew");
        await page.goto("/my-tools");
        const card = page.locator("[data-slot=my-tool-card]").filter({ hasText: code });
        if ((await card.count()) > 0) await checkIn(page, code);
      } finally {
        await context.close();
      }
    }
    const context = await openContext(ctx.browser, ctx.baseUrl, DESKTOP);
    const page = await context.newPage();
    try {
      await signIn(page, "Jordan P.", "manager");
      await confirmRetire(page, code);
      ctx.state.retired = true;
    } finally {
      await context.close();
    }
    return null;
  } catch (error) {
    const message = error instanceof CheckError || error instanceof Error ? error.message : "cleanup failed";
    return `${code} was not retired (${message})`;
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "verify failed";
  const secrets = [process.env.SUPABASE_SERVICE_ROLE_KEY, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY].filter(
    (value): value is string => typeof value === "string" && value.length >= 8,
  );
  console.error(redact(message, secrets));
  process.exitCode = 1;
});
