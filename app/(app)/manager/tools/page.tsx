/**
 * Tools (Lane B, story 10; frames M06–M10, P04, MS1).
 * requireManager() runs FIRST, before any data query (plan §2.4).
 */
import { NoAccess } from "@/components/brand/no-access";
import { ToolsView } from "@/components/manager/tools-view";
import { requireManager } from "@/lib/auth/require-manager";
import { YARD_TIME_ZONE } from "@/lib/dates";
import { getToolsAdmin } from "@/lib/queries/manager";

export default async function Page({ searchParams }: PageProps<"/manager/tools">) {
  const access = await requireManager();
  if (!access.ok) return <NoAccess />;

  const [tools, params] = await Promise.all([getToolsAdmin(), searchParams]);
  const q = typeof params.q === "string" ? params.q : "";
  return <ToolsView tools={tools} timeZone={YARD_TIME_ZONE} initialQuery={q} />;
}
