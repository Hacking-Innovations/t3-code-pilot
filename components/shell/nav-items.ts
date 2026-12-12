/** Nav destinations for the shell. Owned by the scaffold. */
import {
  BoxIcon,
  ChartBarIcon,
  SearchIcon,
  TriangleAlertIcon,
  UserIcon,
  UsersIcon,
  WrenchIcon,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  /** Short label for the phone bottom nav / tabs. */
  short: string;
  icon: LucideIcon;
  count?: "myTools" | "overdue";
}

export const CREW_NAV: NavItem[] = [
  { href: "/find", label: "Find a tool", short: "Find", icon: SearchIcon },
  { href: "/my-tools", label: "My tools", short: "My tools", icon: WrenchIcon, count: "myTools" },
];

export const MANAGER_NAV: NavItem[] = [
  { href: "/manager/who-has-what", label: "Who has what", short: "Out now", icon: UsersIcon },
  { href: "/manager/overdue", label: "Overdue", short: "Overdue", icon: TriangleAlertIcon, count: "overdue" },
  { href: "/manager/tools", label: "Tools", short: "Tools", icon: BoxIcon },
  { href: "/manager/crew", label: "Crew", short: "Crew", icon: UserIcon },
  { href: "/manager/top-tools", label: "Top tools", short: "Top tools", icon: ChartBarIcon },
];

export const MANAGER_HOME = "/manager/who-has-what";
export const ADD_TEST_CREW_HREF = "/manager/people/new";

export function isActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}
