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
      title="Add a test crew member"
      lane="B"
      owner="data + auth + manager screens"
      stories="Q3 manager-only add-test-crew (not in Paper)"
      frames="none (built from existing components)"
    />
  );
}
