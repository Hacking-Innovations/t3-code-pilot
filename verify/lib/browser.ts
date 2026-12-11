import { chromium, type Browser, type BrowserContext, type Locator, type Page, type Response } from "playwright";
import { envFromHtml, type AppEnv } from "./banner";
import { lowercaseCode, randomVfCode } from "./codes";
import { CheckError } from "./report";
import { accessTokenFromCookies } from "./session";
import type { AddEvidence, CheckCtx } from "./state";
import type { PersonName } from "./people";

export const PHONE = { width: 390, height: 844 };
export const DESKTOP = { width: 1280, height: 900 };

const ROLE_LABEL = { crew: "Crew member", manager: "Manager" } as const;
export type SignRole = keyof typeof ROLE_LABEL;

export async function launchBrowser(): Promise<Browser> {
  return chromium.launch({ headless: true });
}

export async function openContext(
  browser: Browser,
  baseUrl: string,
  viewport: { width: number; height: number },
): Promise<BrowserContext> {
  const context = await browser.newContext({ baseURL: baseUrl, viewport });
  context.setDefaultTimeout(20_000);
  context.setDefaultNavigationTimeout(30_000);
  return context;
}

export async function readBanner(page: Page): Promise<AppEnv | null> {
  const response = await page.goto("/");
  const html = response ? await response.text() : await page.content();
  return envFromHtml(html) ?? envFromHtml(await page.content());
}

export async function signIn(page: Page, person: PersonName, role: SignRole): Promise<void> {
  await page.goto("/sign-in");
  await page.locator("[data-slot=sign-in-form]").waitFor();
  await page.getByRole("combobox", { name: "Your name" }).click();
  await page.getByRole("option", { name: new RegExp(`^${escapeRegExp(person)}`) }).click();
  await page.getByRole("combobox", { name: "I am signing in as" }).click();
  await page.getByRole("option", { name: new RegExp(`^${ROLE_LABEL[role]}\\b`) }).click();
  await Promise.all([
    page.waitForURL(role === "manager" ? "**/manager/who-has-what" : "**/find"),
    page.getByRole("button", { name: "Sign in", exact: true }).click(),
  ]);
}

export async function submitWithoutName(page: Page): Promise<void> {
  await page.goto("/sign-in");
  await page.locator("[data-slot=sign-in-form]").waitFor();
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.getByRole("alert").filter({ hasText: "Pick your name" }).waitFor();
}

export async function rolePill(page: Page): Promise<{ text: string; role: string | null }> {
  const pill = page.locator("[data-slot=role-pill]");
  await pill.waitFor();
  return { text: (await pill.innerText()).trim(), role: await pill.getAttribute("data-role") };
}

export async function viewportFit(page: Page): Promise<{ scrollWidth: number; innerWidth: number }> {
  return page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
}

export interface ToolRow {
  code: string;
  name: string;
  status: string;
}

export async function searchFind(page: Page, query: string): Promise<void> {
  const input = page.getByRole("searchbox", { name: "Search tool name or code" });
  await input.fill(query);
}

export async function readFindRows(page: Page): Promise<ToolRow[]> {
  const rows = page.locator("[data-slot=tool-row]");
  const count = await rows.count();
  const out: ToolRow[] = [];
  for (let i = 0; i < count; i++) {
    const row = rows.nth(i);
    const code = (await row.locator("[data-slot=tool-tag]").innerText()).replace(/\s+/g, " ").trim();
    const name = (await row.locator("span.truncate").innerText()).trim();
    const status = (await row.locator("[data-slot=status-badge]").innerText()).trim();
    out.push({ code, name, status });
  }
  return out;
}

export interface MyToolCard {
  code: string;
  badge: string;
  text: string;
}

export async function readMyTools(page: Page): Promise<MyToolCard[]> {
  await page.goto("/my-tools");
  await page.locator("h1, [data-slot=empty-state], [data-slot=my-tool-card]").first().waitFor();
  const cards = page.locator("[data-slot=my-tool-card]");
  const count = await cards.count();
  const out: MyToolCard[] = [];
  for (let i = 0; i < count; i++) {
    const card = cards.nth(i);
    const label = (await card.getAttribute("aria-label")) ?? "";
    const code = label.split(" ")[0] ?? "";
    const badge = (await card.locator("[data-slot=status-badge]").innerText()).trim();
    out.push({ code, badge, text: await card.innerText() });
  }
  return out;
}

export async function emptyStateText(page: Page): Promise<string> {
  return page.locator("[data-slot=empty-state]").innerText();
}

export async function openAvailable(page: Page, code: string): Promise<void> {
  await page.goto("/find");
  await searchFind(page, code);
  const row = page.locator("[data-slot=tool-row]").filter({ hasText: code });
  await row.getByRole("button").click();
  await page.locator("[data-slot=checkout-panel]").waitFor();
}

export function checkoutButton(page: Page): Locator {
  return page.locator("[data-slot=checkout-panel]").getByRole("button", { name: "Check out", exact: true });
}

export async function pickEnabledDay(page: Page): Promise<string> {
  const panel = page.locator("[data-slot=checkout-panel]");
  const day = panel.locator("button[data-day]:not([disabled])").first();
  await day.click();
  await panel.getByText(/Due back\s+[A-Za-z]{3}\s+[A-Za-z]{3}\s+\d{1,2}/).waitFor();
  const text = await panel.innerText();
  const match = text.match(/Due back\s+([A-Za-z]{3}\s+[A-Za-z]{3}\s+\d{1,2})/);
  if (!match) throw new CheckError("The sheet did not show a due date after a day was picked");
  return match[1];
}

export async function submitCheckout(page: Page, code: string): Promise<void> {
  const panel = page.locator("[data-slot=checkout-panel]");
  const button = panel.getByRole("button", { name: `Check out ${code}`, exact: true });
  if (await button.isDisabled()) throw new CheckError(`Check out ${code} stayed disabled after a date was picked`);
  await button.click();
  await page.getByText(`${code} is checked out to you`).waitFor();
  await page.waitForURL("**/my-tools");
}

export async function checkIn(page: Page, code: string): Promise<void> {
  await page.goto("/my-tools");
  const card = page.locator("[data-slot=my-tool-card]").filter({ hasText: code });
  await card.getByRole("button", { name: "Check in" }).click();
  await page.getByRole("button", { name: "Yes, check it in" }).click();
  await page.getByText(`${code} checked in`).waitFor();
  await card.waitFor({ state: "detached" });
}

export async function sessionJwt(context: BrowserContext, supabaseUrl: string): Promise<string> {
  const cookies = await context.cookies();
  const token = accessTokenFromCookies(
    cookies.map((cookie) => ({ name: cookie.name, value: cookie.value })),
    supabaseUrl,
  );
  if (!token) throw new CheckError("The signed-in browser has no session JWT");
  return token;
}

export async function sheetText(page: Page): Promise<string> {
  const sheet = page.locator("[data-slot=checkout-panel], [data-slot=cant-checkout-panel]");
  if ((await sheet.count()) === 0) return "";
  return sheet.first().innerText();
}

async function fillAddDialog(page: Page, name: string, code: string): Promise<void> {
  await page.goto("/manager/tools");
  await page.getByRole("button", { name: "Add tool", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Tool name").fill(name);
  await dialog.getByLabel("Short code").fill(code);
  await dialog.getByRole("button", { name: "Add tool", exact: true }).click();
}

/** Create VF-#### through the manager UI. Lowercase is what gets typed. */
export async function provisionTool(ctx: CheckCtx): Promise<AddEvidence> {
  const context = await openContext(ctx.browser, ctx.baseUrl, DESKTOP);
  const page = await context.newPage();
  try {
    await signIn(page, "Jordan P.", "manager");
    for (let attempt = 0; attempt < 5; attempt++) {
      const code = randomVfCode();
      const typed = lowercaseCode(code);
      await fillAddDialog(page, ctx.state.toolName, typed);
      const which = await firstVisible([
        ["added", page.getByText(`${code} ${ctx.state.toolName} added`)],
        ["taken", page.getByText(/already used by/i)],
      ]);
      if (which === "taken") {
        await page.keyboard.press("Escape");
        continue;
      }
      if (which !== "added") throw new CheckError(`Add tool did not confirm ${code}`);
      await page.getByLabel("Search tool name or code").fill(code);
      const row = page.locator("table tbody tr").filter({ hasText: code });
      await row.waitFor();
      const rowText = await row.innerText();
      const showedAvailable = rowText.includes("Available");
      const savedUppercase = rowText.includes(code) && !rowText.includes(typed);
      if (!showedAvailable) throw new CheckError(`${code} was added but the manager list did not show Available`);
      if (!savedUppercase) throw new CheckError(`${code} was not saved in uppercase`);
      return { code, name: ctx.state.toolName, showedAvailable, savedUppercase };
    }
    throw new CheckError("Could not find a free VF- code after 5 tries");
  } finally {
    await context.close();
  }
}

export async function expectTakenCode(page: Page, code: string, name: string): Promise<void> {
  await fillAddDialog(page, name, lowercaseCode(code));
  const dialog = page.getByRole("dialog");
  await dialog.getByText(/already used by/i).waitFor();
  await page.keyboard.press("Escape");
}

export async function expectRetireBlocked(page: Page, code: string): Promise<void> {
  await page.goto("/manager/tools");
  await page.getByLabel("Search tool name or code").fill(code);
  await page.getByRole("button", { name: `Retire ${code}` }).click();
  const alert = page.getByRole("alert").filter({ hasText: "Check it in first" });
  const confirm = page.getByRole("dialog").getByRole("button", { name: "Retire tool" });
  if ((await alert.count()) === 0 && (await confirm.isEnabled())) {
    await confirm.click();
  }
  await alert.waitFor();
  await page.keyboard.press("Escape");
}

export async function confirmRetire(page: Page, code: string): Promise<void> {
  await page.goto("/manager/tools");
  await page.getByLabel("Search tool name or code").fill(code);
  await page.getByRole("button", { name: `Retire ${code}` }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Retire tool" }).click();
  // The success toast. The blocked alert also contains the word "retired", so match this sentence.
  await page.getByText("pick list anymore").waitFor();
}

export async function managerShowsRetired(page: Page, code: string): Promise<void> {
  await page.goto("/manager/tools");
  await page.getByLabel("Search tool name or code").fill(code);
  const row = page.locator("table tbody tr").filter({ hasText: code });
  await row.waitFor();
  const text = await row.innerText();
  if (!text.includes("Retired")) throw new CheckError(`${code} is not marked Retired for the manager`);
}

export async function crewFindLacks(page: Page, code: string): Promise<void> {
  await page.goto("/find");
  await searchFind(page, code);
  await page.getByText(/No tool matches/).waitFor();
  const rows = await readFindRows(page);
  if (rows.some((row) => row.code === code)) throw new CheckError(`${code} is still on crew Find`);
}

export async function tableRowTexts(page: Page): Promise<string[]> {
  const rows = page.locator("table tbody tr");
  await rows.first().waitFor({ timeout: 8000 }).catch(() => {});
  const count = await rows.count();
  const out: string[] = [];
  for (let i = 0; i < count; i++) out.push(await rows.nth(i).innerText());
  return out;
}

export async function capturePage(page: Page, path: string): Promise<string> {
  const chunks: string[] = [];
  const pending: Promise<void>[] = [];
  const onResponse = (response: Response) => {
    const type = response.headers()["content-type"] ?? "";
    const url = response.url();
    if (url.includes("/_next/static/")) return;
    if (!type.includes("text/html") && !type.includes("text/x-component")) return;
    pending.push(
      response.text().then(
        (body) => {
          chunks.push(body);
        },
        () => undefined,
      ),
    );
  };
  page.on("response", onResponse);
  try {
    await page.goto(path);
    await page.getByText("This page is for managers").waitFor();
    await Promise.all(pending);
    chunks.push(await page.content());
  } finally {
    page.off("response", onResponse);
  }
  return chunks.join("\n");
}

/** Body text of the winner's toast or the loser's sheet. Polls so a late toast still counts. */
export async function raceOutcome(page: Page, code: string): Promise<"success" | "lost" | "other"> {
  const deadline = Date.now() + 20_000;
  while (Date.now() < deadline) {
    const text = await page.locator("body").innerText();
    if (text.includes(`${code} is checked out to you`)) return "success";
    if (page.url().includes("/my-tools") && text.includes(code)) return "success";
    if (text.includes("Someone just checked this out") || text.includes("Already checked out")) return "lost";
    await page.waitForTimeout(200);
  }
  return "other";
}

export async function armCheckout(page: Page, code: string): Promise<Locator> {
  await openAvailable(page, code);
  await pickEnabledDay(page);
  const button = page.locator("[data-slot=checkout-panel]").getByRole("button", { name: `Check out ${code}`, exact: true });
  await button.waitFor();
  if (await button.isDisabled()) throw new CheckError(`Could not arm Check out for ${code}`);
  return button;
}

async function firstVisible(options: readonly (readonly [string, Locator])[]): Promise<string> {
  const waits = options.map(([label, locator]) => locator.waitFor({ timeout: 15_000 }).then(() => label));
  void Promise.allSettled(waits);
  return Promise.any(waits);
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
