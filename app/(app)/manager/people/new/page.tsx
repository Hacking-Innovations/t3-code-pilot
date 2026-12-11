/**
 * Add a test crew member (Lane B, Q3; not in Paper, built from existing components).
 * Manager only; reached from the avatar menu, not from the crew list.
 * requireManager() runs FIRST (plan §2.4); addCrewMember() checks again on the server.
 */
import { NoAccess } from "@/components/brand/no-access";
import { AddCrewForm } from "@/components/manager/add-crew-form";
import { PageHeader } from "@/components/manager/common";
import { requireManager } from "@/lib/auth/require-manager";

export default async function Page() {
  const access = await requireManager();
  if (!access.ok) return <NoAccess />;

  return (
    <section className="flex max-w-xl flex-col">
      <PageHeader
        title="Add a test crew member"
        subtitle="For the demo only. New people are always crew members, never managers."
        subtitleOnPhone
      />
      <AddCrewForm />
    </section>
  );
}
