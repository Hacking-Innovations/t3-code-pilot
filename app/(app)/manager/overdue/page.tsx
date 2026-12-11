/** OWNED BY LANE B (subagent 3, manager screens). Scaffold placeholder. */
import { NoAccess } from "@/components/brand/no-access";
import { LanePlaceholder } from "@/components/scaffold/lane-placeholder";
import { requireManager } from "@/lib/auth/require-manager";

export default async function Page() {
  // requireManager() runs BEFORE any data query (plan §2.4).
  const access = await requireManager();
  if (!access.ok) return <NoAccess />;
  return (
    <LanePlaceholder
      title="Overdue"
      lane="B"
      owner="data + auth + manager screens"
      stories="8 (overdue)"
      frames="22, 33 (P02)"
    />
  );
}
