import { capturePage, DESKTOP, openContext, PHONE, rolePill, sessionJwt, signIn } from "../lib/browser";
import type { Page } from "playwright";
import { formatBundleHits, scanBundleTree } from "../lib/bundles";
import { OTHER_THAN, type PersonName } from "../lib/people";
import { MANAGER_PATHS, NO_ACCESS, payloadProblems } from "../lib/payload";
import { CheckError } from "../lib/report";
import {
  ANON_RPCS,
  anonRpcBody,
  errorText,
  isAccessError,
  isAnonExecuteDenied,
  isEmptyArray,
  MANAGER_VIEWS,
  restCall,
  rowsBelongTo,
} from "../lib/rest";
import { jwtSub } from "../lib/session";
import type { CheckCtx } from "../lib/state";

const NIL = "00000000-0000-4000-8000-000000000099";

/** 12 — crew is blocked in the page and the API, a manager's crew session is crew, anon RPCs are denied, bundles are clean. */
export async function check12(ctx: CheckCtx): Promise<void> {
  await assertBlocked(ctx, "Alex R.");
  await assertBlocked(ctx, "Jordan P.");

  const manager = await openContext(ctx.browser, ctx.baseUrl, DESKTOP);
  const managerPage = await manager.newPage();
  try {
    await signIn(managerPage, "Jordan P.", "manager");
    const pill = await rolePill(managerPage);
    if (pill.text !== "Manager" || pill.role !== "manager") {
      throw new CheckError(`Jordan's manager pill is "${pill.text}"`);
    }
    const findHtml = await pageHtml(managerPage, "/find");
    const toolsHtml = await pageHtml(managerPage, "/manager/tools");
    const signInHtml = await anonymousHtml(ctx, "/sign-in");
    const hits = await scanBundleTree(ctx.baseUrl, [findHtml, toolsHtml, signInHtml], ctx.env.serviceRoleKey);
    const bundle = formatBundleHits(hits);
    if (bundle) throw new CheckError(bundle);
  } finally {
    await manager.close();
  }

  for (const name of ANON_RPCS) {
    const result = await restCall(ctx.env.supabaseUrl, ctx.env.anonKey, null, {
      method: "POST",
      path: `/rest/v1/rpc/${name}`,
      body: anonRpcBody(name),
    });
    if (!isAnonExecuteDenied(result.status, result.body, result.text)) {
      throw new CheckError(`anon ${name} was not denied (${result.status})`);
    }
  }
}

async function assertBlocked(ctx: CheckCtx, person: PersonName): Promise<void> {
  const context = await openContext(ctx.browser, ctx.baseUrl, PHONE);
  const page = await context.newPage();
  try {
    await signIn(page, person, "crew");
    const pill = await rolePill(page);
    if (pill.text !== "Crew member" || pill.role !== "crew") {
      throw new CheckError(`${person} as crew has pill "${pill.text}"`);
    }

    for (const path of MANAGER_PATHS) {
      const payload = await capturePage(page, path);
      if (!payload.includes(NO_ACCESS)) throw new CheckError(`${path} did not show "${NO_ACCESS}"`);
      const problems = payloadProblems(payload, OTHER_THAN[person]);
      if (problems.length > 0) throw new CheckError(`${path} payload: ${problems.join("; ")}`);
    }

    const jwt = await sessionJwt(context, ctx.env.supabaseUrl);
    const personId = jwtSub(jwt);
    if (!personId) throw new CheckError("Session JWT has no sub");
    await assertCrewRest(ctx, jwt, personId, person);
  } finally {
    await context.close();
  }
}

async function assertCrewRest(ctx: CheckCtx, jwt: string, personId: string, person: PersonName): Promise<void> {
  const people = await restCall(ctx.env.supabaseUrl, ctx.env.anonKey, jwt, {
    method: "GET",
    path: "/rest/v1/people?select=id,display_name",
  });
  if (!rowsBelongTo(people.body, "id", personId)) {
    throw new CheckError(`${person} people REST did not return only their row`);
  }

  const checkouts = await restCall(ctx.env.supabaseUrl, ctx.env.anonKey, jwt, {
    method: "GET",
    path: "/rest/v1/checkouts?select=id,person_id",
  });
  if (!rowsBelongTo(checkouts.body, "person_id", personId)) {
    throw new CheckError(`${person} checkouts REST did not return only their rows`);
  }

  for (const view of MANAGER_VIEWS) {
    const result = await restCall(ctx.env.supabaseUrl, ctx.env.anonKey, jwt, {
      method: "GET",
      path: `/rest/v1/${view}?select=*`,
    });
    if (result.status < 200 || result.status >= 300 || !isEmptyArray(result.body)) {
      throw new CheckError(`${person} ${view} did not return 0 rows`);
    }
  }

  const probe = `ZZ-${String(personId.charCodeAt(0)).padStart(4, "0")}`.slice(0, 7);
  const toolInsert = await restCall(ctx.env.supabaseUrl, ctx.env.anonKey, jwt, {
    method: "POST",
    path: "/rest/v1/tools",
    body: { code: probe, name: "Verify probe" },
  });
  if (!isAccessError(toolInsert.status, toolInsert.body, toolInsert.text)) {
    throw new CheckError(`${person} insert into tools did not error`);
  }

  const retire = await restCall(ctx.env.supabaseUrl, ctx.env.anonKey, jwt, {
    method: "POST",
    path: "/rest/v1/rpc/retire_tool",
    body: { p_tool_id: NIL },
  });
  if (!isAccessError(retire.status, retire.body, retire.text)) {
    throw new CheckError(`${person} retire_tool did not error`);
  }

  for (const call of sessionProbes(personId)) {
    const result = await restCall(ctx.env.supabaseUrl, ctx.env.anonKey, jwt, call);
    if (!isAccessError(result.status, result.body, result.text)) {
      throw new CheckError(`${person} app_sessions ${call.method} did not error`);
    }
  }

  const due = "2099-01-01";
  const extras = [
    { checked_out_at: "2099-01-01T00:00:00Z" },
    { is_demo: true },
    { checked_in_by: personId },
  ];
  for (const extra of extras) {
    const result = await restCall(ctx.env.supabaseUrl, ctx.env.anonKey, jwt, {
      method: "POST",
      path: "/rest/v1/checkouts",
      body: { tool_id: NIL, due_on: due, ...extra },
    });
    if (!isAccessError(result.status, result.body, result.text)) {
      throw new CheckError(`${person} checkouts insert with ${Object.keys(extra)[0]} did not error (${errorText(result.body, "")})`);
    }
  }
}

function sessionProbes(personId: string) {
  return [
    { method: "GET", path: "/rest/v1/app_sessions?select=session_id" },
    {
      method: "POST",
      path: "/rest/v1/app_sessions",
      body: { session_id: NIL, person_id: personId, acting_role: "manager" },
    },
  ];
}

async function pageHtml(page: Page, path: string): Promise<string> {
  await page.goto(path);
  return page.content();
}

async function anonymousHtml(ctx: CheckCtx, path: string): Promise<string> {
  const context = await openContext(ctx.browser, ctx.baseUrl, DESKTOP);
  const page = await context.newPage();
  try {
    await page.goto(path);
    return await page.content();
  } finally {
    await context.close();
  }
}
