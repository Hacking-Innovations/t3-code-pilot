/**
 * Tool history (Lane B, story 9; frames M05, P03, MS1 "only added").
 * requireManager() runs FIRST, before any data query (plan §2.4).
 * An unknown or malformed id shows a friendly empty state (no crash, no query for a non-uuid).
 */
import Link from "next/link";
import { SearchXIcon } from "lucide-react";
import { EmptyState } from "@/components/brand/empty-state";
import { NoAccess } from "@/components/brand/no-access";
import { PageHeader } from "@/components/manager/common";
import {
  BackToTools,
  HistoryTimeline,
  NeverCheckedOut,
  ToolHeading,
  ToolSummaryCard,
} from "@/components/manager/tool-history";
import { Button } from "@/components/ui/button";
import { requireManager } from "@/lib/auth/require-manager";
import { YARD_TIME_ZONE } from "@/lib/dates";
import { getToolHistory } from "@/lib/queries/manager";

export default async function Page({ params }: PageProps<"/manager/tools/[id]/history">) {
  const access = await requireManager();
  if (!access.ok) return <NoAccess />;

  const { id } = await params;
  const { tool, events } = await getToolHistory(id);

  if (!tool) {
    return (
      <section className="flex flex-col gap-2">
        <BackToTools />
        <PageHeader title="Tool history" />
        <EmptyState
          icon={SearchXIcon}
          title="We couldn't find that tool"
          description="The link may be old or mistyped. Pick the tool from the Tools list to see its history."
          action={
            <Button asChild size="lg">
              <Link href="/manager/tools">Go to Tools</Link>
            </Button>
          }
        />
      </section>
    );
  }

  const checkoutsShown = events.some((event) => event.event !== "added");

  return (
    <section className="flex flex-col gap-2">
      <PageHeader
        title="Tool history"
        subtitle="Check-outs and check-ins in time order, including the current one."
      />
      <BackToTools />
      <div className="mt-4 flex flex-col gap-8">
        <ToolHeading tool={tool} />
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_26rem] lg:items-start">
          <div className="flex flex-col gap-5">
            <h3 className="type-caps text-muted-foreground">
              <span className="hidden md:inline">History · </span>Newest first
            </h3>
            {checkoutsShown ? (
              <HistoryTimeline events={events} timeZone={YARD_TIME_ZONE} />
            ) : (
              <NeverCheckedOut tool={tool} timeZone={YARD_TIME_ZONE} />
            )}
          </div>
          <ToolSummaryCard tool={tool} timeZone={YARD_TIME_ZONE} />
        </div>
      </div>
    </section>
  );
}
