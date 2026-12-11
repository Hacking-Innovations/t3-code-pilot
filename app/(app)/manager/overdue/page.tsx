/**
 * Overdue (Lane B, story 8; frames M04, P02, MS1 "Overdue · empty").
 * Same rows the sidebar Overdue badge counts (v_overdue).
 * requireManager() runs FIRST, before any data query (plan §2.4).
 */
import { CheckIcon, TriangleAlertIcon } from "lucide-react";
import { EmptyState } from "@/components/brand/empty-state";
import { NoAccess } from "@/components/brand/no-access";
import { PageHeader } from "@/components/manager/common";
import { OpenCheckoutCards, OverdueTable } from "@/components/manager/open-checkout-list";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { requireManager } from "@/lib/auth/require-manager";
import { getOverdue, getYardToday } from "@/lib/queries/manager";

export default async function Page() {
  const access = await requireManager();
  if (!access.ok) return <NoAccess />;

  const [rows, today] = await Promise.all([getOverdue(), getYardToday()]);

  return (
    <section className="flex flex-col">
      <PageHeader title="Overdue" subtitle="Past their expected return date, oldest first." />
      {rows.length === 0 ? (
        <EmptyState
          icon={CheckIcon}
          title="Nothing is overdue"
          description="Every checked-out tool is still inside its return date."
        />
      ) : (
        <div className="flex flex-col gap-6">
          <Alert variant="destructive" className="hidden w-fit md:grid">
            <TriangleAlertIcon aria-hidden />
            <AlertTitle className="text-lg">
              {rows.length} {rows.length === 1 ? "tool is" : "tools are"} overdue
            </AlertTitle>
            <AlertDescription className="text-base">
              Follow up with the crew member in person. Reminders by text or email come later.
            </AlertDescription>
          </Alert>
          <OverdueTable rows={rows} />
          <OpenCheckoutCards rows={rows} today={today} />
          <p className="text-base text-muted-foreground md:hidden">
            Oldest first. Follow up in person; reminders come later.
          </p>
        </div>
      )}
    </section>
  );
}
