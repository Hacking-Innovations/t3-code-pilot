"use client";
/** Phone bottom nav (ink slab): Find, My tools [count], and Manager for manager sessions. */
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ShieldIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { CountBadge } from "./count-badge";
import { CREW_NAV, MANAGER_HOME, isActive, type NavItem } from "./nav-items";
import type { ShellProps } from "./types";

export function BottomNav({ session, counts }: ShellProps) {
  const pathname = usePathname();
  const items: NavItem[] = [...CREW_NAV];
  if (session.actingRole === "manager") {
    items.push({ href: MANAGER_HOME, label: "Manager", short: "Manager", icon: ShieldIcon });
  }
  return (
    <nav
      aria-label="Main"
      data-slot="bottom-nav"
      className="fixed inset-x-0 bottom-0 z-40 bg-secondary pb-[env(safe-area-inset-bottom)] text-secondary-foreground md:hidden"
    >
      <ul className="flex">
        {items.map((item) => {
          const active =
            item.href === MANAGER_HOME ? pathname.startsWith("/manager") : isActive(pathname, item.href);
          const count = item.count ? counts?.[item.count] : undefined;
          return (
            <li key={item.href} className="flex-1">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex min-h-target-lg flex-col items-center justify-center gap-1 px-2 py-2 text-sm",
                  active && "font-bold",
                )}
              >
                {active ? <span aria-hidden className="absolute inset-x-6 top-0 h-1 rounded-b bg-primary" /> : null}
                <span className="relative">
                  <item.icon aria-hidden className="size-6" />
                  <CountBadge count={count} className="absolute -top-2 -right-4" />
                </span>
                {item.short}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
