/**
 * Signed-in layout: wraps every crew and manager page in the shell.
 * Owned by the scaffold. Lanes request changes here in their PR body.
 */
import { redirect } from "next/navigation";
import { AppShell } from "@/components/shell";
import { getSession } from "@/lib/auth/session";
import { getMyCheckouts } from "@/lib/queries/crew";
import { getOverdueCount } from "@/lib/queries/manager";

/** A nav count that fails to load is left out; it never breaks the layout. */
async function countOrUndefined(load: () => Promise<number | undefined>): Promise<number | undefined> {
  try {
    return await load();
  } catch {
    return undefined;
  }
}

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const session = await getSession();
  if (!session) redirect("/sign-in");
  const [myTools, overdue] = await Promise.all([
    countOrUndefined(async () => {
      const mine = await getMyCheckouts(session.personId);
      return mine.ok ? mine.data.length : undefined;
    }),
    session.actingRole === "manager" ? countOrUndefined(getOverdueCount) : undefined,
  ]);
  return (
    <AppShell session={session} counts={{ myTools, overdue }}>
      {children}
    </AppShell>
  );
}
