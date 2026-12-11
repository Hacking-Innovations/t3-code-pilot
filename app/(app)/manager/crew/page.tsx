/**
 * Crew (Lane B, story 11; frames M11, P05, MS1 "Crew · loading").
 * Read-only list: no add/edit/remove controls here (v1). The manager-only
 * "Add a test crew member" page lives at /manager/people/new and is not linked from here.
 * requireManager() runs FIRST, before any data query (plan §2.4).
 */
import { UsersIcon } from "lucide-react";
import { EmptyState } from "@/components/brand/empty-state";
import { NoAccess } from "@/components/brand/no-access";
import { PageHeader } from "@/components/manager/common";
import { CrewCards, CrewTable, DemoPeopleNote } from "@/components/manager/crew-list";
import { requireManager } from "@/lib/auth/require-manager";
import { getCrew } from "@/lib/queries/manager";

export default async function Page() {
  const access = await requireManager();
  if (!access.ok) return <NoAccess />;

  const crew = await getCrew();
  const count = `${crew.length} ${crew.length === 1 ? "person" : "people"}`;

  return (
    <section className="flex flex-col">
      <PageHeader title="Crew" subtitle={`Everyone who can check tools out. ${count}.`} />
      {crew.length === 0 ? (
        <EmptyState icon={UsersIcon} title="No one on the crew yet" />
      ) : (
        <div className="flex flex-col gap-6">
          <CrewTable crew={crew} />
          <CrewCards crew={crew} />
          <DemoPeopleNote />
        </div>
      )}
    </section>
  );
}
