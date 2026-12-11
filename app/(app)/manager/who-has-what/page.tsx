/**
 * Who has what (Lane B, story 7; frames M02, M03, P01, MS1).
 * requireManager() runs FIRST, before any data query (plan §2.4).
 */
import Link from "next/link";
import { formatInTimeZone } from "date-fns-tz";
import { TriangleAlertIcon } from "lucide-react";
import { NoAccess } from "@/components/brand/no-access";
import { PageHeader } from "@/components/manager/common";
import { WhoHasWhatView } from "@/components/manager/who-has-what-view";
import { Button } from "@/components/ui/button";
import { requireManager } from "@/lib/auth/require-manager";
import { YARD_TIME_ZONE, formatDay } from "@/lib/dates";
import { getWhoHasWhat, getYardToday } from "@/lib/queries/manager";

export default async function Page({ searchParams }: PageProps<"/manager/who-has-what">) {
  const access = await requireManager();
  if (!access.ok) return <NoAccess />;

  const [rows, today, params] = await Promise.all([getWhoHasWhat(), getYardToday(), searchParams]);
  const q = typeof params.q === "string" ? params.q : "";
  const overdue = rows.filter((row) => row.daysLate > 0).length;

  return (
    <section className="flex flex-col">
      <PageHeader
        title="Who has what"
        subtitle={`Every tool that's out right now. Today is ${formatDay(today)}.`}
        action={
          <Button asChild variant="outline" size="lg" className="hidden md:inline-flex">
            <Link href="/manager/overdue">
              <TriangleAlertIcon aria-hidden /> Overdue ({overdue})
            </Link>
          </Button>
        }
      />
      <WhoHasWhatView
        rows={rows}
        today={today}
        timeZone={YARD_TIME_ZONE}
        loadedAt={formatInTimeZone(new Date(), YARD_TIME_ZONE, "h:mm a")}
        initialQuery={q}
      />
    </section>
  );
}
