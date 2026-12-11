"use client";
/** Desktop sidebar (DS-02 Sidebar): ink slab, yellow active item, faint yellow tint on hover. */
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { CountBadge } from "./count-badge";
import { Logo } from "./logo";
import { CREW_NAV, MANAGER_NAV, isActive, type NavItem } from "./nav-items";
import type { ShellProps } from "./types";

/**
 * Hover is a faint yellow tint on the ink slab (white text stays AA); the
 * active item is the solid yellow fill with ink text and bold, also on hover.
 */
const NAV_BUTTON = [
  "h-target text-base",
  "hover:bg-sidebar-primary/15 hover:text-sidebar-foreground",
  "active:bg-sidebar-primary/25 active:text-sidebar-foreground",
  "data-active:bg-sidebar-primary data-active:font-bold data-active:text-sidebar-primary-foreground",
  "data-active:hover:bg-sidebar-primary data-active:hover:text-sidebar-primary-foreground",
].join(" ");

function NavGroup({ label, items, counts, pathname }: { label: string; items: NavItem[]; pathname: string } & Pick<ShellProps, "counts">) {
  return (
    <SidebarGroup>
      <SidebarGroupLabel className="type-caps text-sidebar-foreground/80">{label}</SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu>
          {items.map((item) => {
            const active = isActive(pathname, item.href);
            const count = item.count ? counts?.[item.count] : undefined;
            return (
              <SidebarMenuItem key={item.href}>
                <SidebarMenuButton asChild isActive={active} className={NAV_BUTTON}>
                  <Link href={item.href} aria-current={active ? "page" : undefined}>
                    <item.icon aria-hidden />
                    <span>{item.label}</span>
                    <CountBadge count={count} className="ml-auto" />
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            );
          })}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
}

export function AppSidebar({ session, counts }: ShellProps) {
  const pathname = usePathname();
  const manager = session.actingRole === "manager";
  return (
    <Sidebar collapsible="none" className="sticky top-0 hidden h-svh md:flex">
      <SidebarHeader className="p-4">
        <Logo subtitle="Demo yard · T1 test" />
      </SidebarHeader>
      <SidebarContent>
        <NavGroup label="Crew" items={CREW_NAV} counts={counts} pathname={pathname} />
        {manager ? <NavGroup label="Manager" items={MANAGER_NAV} counts={counts} pathname={pathname} /> : null}
      </SidebarContent>
      <SidebarFooter className="border-t border-sidebar-border p-4">
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
            {session.initials}
          </span>
          <span className="flex flex-col leading-tight">
            <span className="font-bold">{session.displayName}</span>
            <span className="text-xs">{manager ? "Manager · also crew" : "Crew member"}</span>
          </span>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
