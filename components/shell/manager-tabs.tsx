"use client";
/** Manager phone Tabs: Out now / Overdue / Tools / Crew. Shown on /manager/* for manager sessions only. */
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { MANAGER_NAV, isActive } from "./nav-items";
import type { ShellProps } from "./types";

export function ManagerTabs({ session }: Pick<ShellProps, "session">) {
  const pathname = usePathname();
  if (session.actingRole !== "manager" || !pathname.startsWith("/manager")) return null;
  return (
    <nav aria-label="Manager sections" className="px-4 pb-2 md:hidden">
      <ul className="flex rounded-md border-2 border-foreground p-1">
        {MANAGER_NAV.map((item) => {
          const active = isActive(pathname, item.href);
          return (
            <li key={item.href} className="flex-1">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-target items-center justify-center rounded-sm px-1 text-sm font-bold",
                  active ? "bg-secondary text-secondary-foreground" : "text-foreground",
                )}
              >
                {item.short}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
