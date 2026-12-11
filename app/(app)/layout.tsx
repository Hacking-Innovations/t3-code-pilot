/**
 * Signed-in layout: wraps every crew and manager page in the shell.
 * Owned by the scaffold. Lanes request changes here in their PR body.
 */
import { redirect } from "next/navigation";
import { AppShell } from "@/components/shell";
import { getSession } from "@/lib/auth/session";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const session = await getSession();
  if (!session) redirect("/sign-in");
  // Nav counts (My tools, Overdue) are optional; wired in once lanes ship their queries.
  return <AppShell session={session}>{children}</AppShell>;
}
