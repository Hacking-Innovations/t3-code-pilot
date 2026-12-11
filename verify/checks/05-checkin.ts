import { checkIn, openContext, PHONE, sessionJwt, signIn } from "../lib/browser";
import { CheckError } from "../lib/report";
import { errorText, isNotYours, restCall } from "../lib/rest";
import { requireTool, type CheckCtx } from "../lib/state";

/**
 * 05 — Alex checks the VF tool in. It leaves My tools and is Available on Find.
 * Sam's check-in of Alex's CD-07 (the call checkinTool makes: check_in_tool) returns NOT_YOURS.
 */
export async function check05(ctx: CheckCtx): Promise<void> {
  const tool = requireTool(ctx);
  const alex = await openContext(ctx.browser, ctx.baseUrl, PHONE);
  const alexPage = await alex.newPage();
  try {
    await signIn(alexPage, "Alex R.", "crew");
    await checkIn(alexPage, tool.code);
    const still = await alexPage.locator("[data-slot=my-tool-card]").filter({ hasText: tool.code }).count();
    if (still !== 0) throw new CheckError(`${tool.code} is still on My tools`);

    await alexPage.goto("/find");
    const input = alexPage.getByRole("searchbox", { name: "Search tool name or code" });
    await input.fill(tool.code);
    const row = alexPage.locator("[data-slot=tool-row]").filter({ hasText: tool.code });
    await row.waitFor();
    const status = (await row.locator("[data-slot=status-badge]").innerText()).trim();
    if (!/available/i.test(status)) throw new CheckError(`${tool.code} is "${status}" on Find after check-in`);

    const alexJwt = await sessionJwt(alex, ctx.env.supabaseUrl);
    const listed = await restCall(ctx.env.supabaseUrl, ctx.env.anonKey, alexJwt, {
      method: "POST",
      path: "/rest/v1/rpc/crew_tools",
      body: { q: "CD-07" },
    });
    const rows = Array.isArray(listed.body) ? listed.body : [];
    const cd07 = rows.find((row) => row && typeof row === "object" && (row as { code?: string }).code === "CD-07") as
      | { id?: string }
      | undefined;
    if (!cd07?.id) throw new CheckError("crew_tools did not return CD-07");

    const sam = await openContext(ctx.browser, ctx.baseUrl, PHONE);
    const samPage = await sam.newPage();
    try {
      await signIn(samPage, "Sam K.", "crew");
      const samJwt = await sessionJwt(sam, ctx.env.supabaseUrl);
      const denied = await restCall(ctx.env.supabaseUrl, ctx.env.anonKey, samJwt, {
        method: "POST",
        path: "/rest/v1/rpc/check_in_tool",
        body: { p_tool_id: cd07.id },
      });
      if (!isNotYours(denied.status, denied.body, denied.text)) {
        throw new CheckError(`Sam's check-in of CD-07 did not return NOT_YOURS (${denied.status} ${errorText(denied.body, "")})`);
      }
    } finally {
      await sam.close();
    }

    ctx.state.holder = null;
  } finally {
    await alex.close();
  }
}
