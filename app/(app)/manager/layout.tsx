/**
 * OWNED BY LANE B. Scaffold placeholder.
 * Second guard only (plan §2.4): every manager page.tsx must ALSO call
 * requireManager() before any data query, because layouts and pages render in parallel.
 */
import { NoAccess } from "@/components/brand/no-access";
import { requireManager } from "@/lib/auth/require-manager";

export default async function ManagerLayout({ children }: LayoutProps<"/manager">) {
  const access = await requireManager();
  if (!access.ok) return <NoAccess />;
  return <>{children}</>;
}
