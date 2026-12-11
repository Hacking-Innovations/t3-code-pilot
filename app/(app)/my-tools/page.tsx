/**
 * /my-tools — the signed-in person's open checkouts (Lane A; stories 4, 5;
 * frames 09, 11, 12, 17, 18, 30, 37). Managers are crew too and see their own.
 */
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SearchIcon } from "lucide-react";
import { OfflineBanner } from "@/components/brand/offline-banner";
import { CheckinDialog } from "@/components/crew/checkin-dialog";
import { formatClock } from "@/components/crew/logic";
import { MyToolCard } from "@/components/crew/my-tool-card";
import { MyToolsHeader, MyToolsLoadError } from "@/components/crew/my-tools-states";
import { NothingOut } from "@/components/crew/nothing-out";
import { getSession } from "@/lib/auth/session";
import { isOverdue, yardToday } from "@/lib/dates";
import { getMyCheckouts } from "@/lib/queries/crew";

export const metadata: Metadata = { title: "My tools · Tool Checkout" };

export default async function MyToolsPage() {
  const session = await getSession();
  if (!session) redirect("/sign-in");

  const result = await getMyCheckouts(session.personId);
  const today = yardToday();
  const manager = session.actingRole === "manager";

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 md:mx-0">
      {manager ? <p className="type-caps hidden pt-2 tracking-[0.14em] text-muted-foreground md:block">Crew view</p> : null}
      <MyToolsHeader count={result.ok ? result.data.length : undefined} />
      {manager ? (
        <p className="hidden text-lg text-muted-foreground md:block">Tools checked out to {session.displayName}</p>
      ) : null}

      {!result.ok ? (
        <MyToolsLoadError />
      ) : result.data.length === 0 ? (
        <NothingOut />
      ) : (
        <>
          <OfflineBanner
            description={`Checking in needs a signal. Your list is from ${formatClock(result.loadedAt)}.`}
          />
          {manager ? (
            <Link
              href="/find"
              className="hidden h-14 w-full max-w-xl items-center gap-3 rounded-md border-2 border-input px-4 text-lg text-muted-foreground hover:border-foreground md:flex"
            >
              <SearchIcon aria-hidden className="size-6 text-foreground" /> Find a tool to check out
            </Link>
          ) : null}
          {manager ? (
            <h2 className="type-caps hidden pt-2 tracking-[0.12em] text-muted-foreground md:block">
              Checked out to you · {result.data.length}
            </h2>
          ) : null}
          <ul className="flex flex-col gap-4 md:max-w-xl">
            {result.data.map((c) => (
              <li key={c.id}>
                <MyToolCard
                  checkout={c}
                  today={today}
                  action={<CheckinDialog checkout={c} today={today} emphasis={isOverdue(c.dueOn, today)} />}
                />
              </li>
            ))}
          </ul>
          {manager ? (
            <p className="text-base text-muted-foreground">
              You&apos;re a manager and crew. Check tools out and in here like everyone else.
            </p>
          ) : null}
        </>
      )}
    </div>
  );
}
