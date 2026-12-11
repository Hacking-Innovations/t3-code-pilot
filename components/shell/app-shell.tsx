/**
 * App shell for signed-in pages. Takes `session` (and optional nav counts)
 * as props; it never fetches. Owned by the scaffold.
 *
 * Phone: top bar + manager tabs + content + bottom nav.
 * Desktop (md+): sidebar + top bar + content.
 */
import type { ReactNode } from "react";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar } from "./app-sidebar";
import { BottomNav } from "./bottom-nav";
import { ManagerTabs } from "./manager-tabs";
import { TopBar } from "./top-bar";
import type { ShellProps } from "./types";

export function AppShell({ session, counts, children }: ShellProps & { children: ReactNode }) {
  return (
    <SidebarProvider className="min-h-0 flex-1">
      <AppSidebar session={session} counts={counts} />
      <SidebarInset className="min-w-0">
        <TopBar session={session} />
        <ManagerTabs session={session} />
        <main id="main" className="flex-1 px-4 pt-2 pb-28 md:px-8 md:pb-10">
          {children}
        </main>
        <BottomNav session={session} counts={counts} />
      </SidebarInset>
    </SidebarProvider>
  );
}
