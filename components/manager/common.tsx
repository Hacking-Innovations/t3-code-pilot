/**
 * Small shared pieces for the manager screens (Lane B). No hooks, so they work
 * in server and client components alike.
 */
import Link from "next/link";
import { formatInTimeZone } from "date-fns-tz";
import {
  ArchiveIcon,
  CheckIcon,
  ClockIcon,
  HistoryIcon,
  LogInIcon,
  ShieldIcon,
  TriangleAlertIcon,
  UserIcon,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import { daysUntilDue, formatDay } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { AdminToolStatus, OpenCheckoutRow } from "./types";

/* ------------------------------------------------------------------ headers */

export function PageHeader({
  title,
  subtitle,
  action,
  subtitleOnPhone = false,
}: {
  title: string;
  subtitle?: ReactNode;
  action?: ReactNode;
  /** Phone frames drop the subtitle on most screens. */
  subtitleOnPhone?: boolean;
}) {
  return (
    <header className="flex flex-col gap-4 pb-4 md:flex-row md:items-end md:justify-between md:pb-6">
      <div className="flex min-w-0 flex-col gap-1">
        <p className="type-caps hidden text-muted-foreground md:block">Manager view</p>
        <h1 className="type-display-2xl md:type-display-3xl">{title}</h1>
        {subtitle ? (
          <p className={cn("text-base text-muted-foreground md:text-lg", !subtitleOnPhone && "hidden md:block")}>
            {subtitle}
          </p>
        ) : null}
      </div>
      {action ? <div className="flex shrink-0 flex-col md:flex-row">{action}</div> : null}
    </header>
  );
}

/* ------------------------------------------------------------------ people */

export function Initials({ initials, className }: { initials: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-10 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-bold text-foreground",
        className,
      )}
    >
      {initials}
    </span>
  );
}

export function PersonChip({ initials, name, className }: { initials: string; name: string; className?: string }) {
  return (
    <span className={cn("flex min-w-0 items-center gap-3", className)}>
      <Initials initials={initials} />
      <span className="truncate text-base font-bold">{name}</span>
    </span>
  );
}

/* ------------------------------------------------------------------ pills */

const pillTones = {
  danger: "bg-destructive text-destructive-foreground",
  success: "bg-success text-success-foreground",
  ink: "bg-secondary text-secondary-foreground",
  soft: "bg-accent text-accent-foreground border-foreground",
  muted: "bg-muted text-foreground",
  retired: "bg-muted text-foreground border-dashed border-input",
} as const;

/** Icon + word pill (access floor: never color alone). */
export function Pill({
  icon: Icon,
  tone,
  children,
  size = "sm",
  className,
}: {
  icon: LucideIcon;
  tone: keyof typeof pillTones;
  children: ReactNode;
  size?: "sm" | "md";
  className?: string;
}) {
  return (
    <span
      data-slot="manager-pill"
      className={cn(
        "inline-flex w-fit shrink-0 items-center gap-1 rounded-full border-[1.5px] border-transparent font-bold whitespace-nowrap",
        size === "sm" ? "h-7 px-2.5 text-xs" : "h-9 px-3 text-sm",
        pillTones[tone],
        className,
      )}
    >
      <Icon aria-hidden className={size === "sm" ? "size-3.5" : "size-4"} strokeWidth={2.5} />
      {children}
    </span>
  );
}

export function daysWord(days: number): string {
  return `${days} ${days === 1 ? "day" : "days"}`;
}

export type OpenStatus =
  | { kind: "overdue"; days: number }
  | { kind: "due_today" }
  | { kind: "due_tomorrow" }
  | { kind: "checked_out" };

/** Status of an open checkout; days late comes from the view, "today" from yard_today(). */
export function openCheckoutStatus(row: Pick<OpenCheckoutRow, "daysLate" | "dueOn">, today: string): OpenStatus {
  if (row.daysLate > 0) return { kind: "overdue", days: row.daysLate };
  const until = daysUntilDue(row.dueOn, today);
  if (until === 0) return { kind: "due_today" };
  if (until === 1) return { kind: "due_tomorrow" };
  return { kind: "checked_out" };
}

/** Desktop wording (M02): "Overdue · 3 days", "Due tomorrow", "Checked out". */
export function OpenStatusPill({ status, compact = false }: { status: OpenStatus; compact?: boolean }) {
  switch (status.kind) {
    case "overdue":
      return (
        <Pill icon={TriangleAlertIcon} tone="danger">
          {compact ? `${daysWord(status.days)} late` : `Overdue · ${daysWord(status.days)}`}
        </Pill>
      );
    case "due_today":
      return (
        <Pill icon={ClockIcon} tone="soft">
          {compact ? "Today" : "Due today"}
        </Pill>
      );
    case "due_tomorrow":
      return (
        <Pill icon={ClockIcon} tone="soft">
          {compact ? "Tomorrow" : "Due tomorrow"}
        </Pill>
      );
    case "checked_out":
      return (
        <Pill icon={LogInIcon} tone="ink">
          Checked out
        </Pill>
      );
  }
}

export function LatePill({ days }: { days: number }) {
  return (
    <Pill icon={TriangleAlertIcon} tone="danger">
      {daysWord(days)} late
    </Pill>
  );
}

/** Tools list wording (M06): Available / Overdue / Checked out / Retired. */
export function ToolStatusPill({ status, size }: { status: AdminToolStatus; size?: "sm" | "md" }) {
  switch (status) {
    case "available":
      return (
        <Pill icon={CheckIcon} tone="success" size={size}>
          Available
        </Pill>
      );
    case "overdue":
      return (
        <Pill icon={TriangleAlertIcon} tone="danger" size={size}>
          Overdue
        </Pill>
      );
    case "checked_out":
      return (
        <Pill icon={LogInIcon} tone="ink" size={size}>
          Checked out
        </Pill>
      );
    case "retired":
      return (
        <Pill icon={ArchiveIcon} tone="retired" size={size}>
          Retired
        </Pill>
      );
  }
}

export function OutWithPill({ name, size }: { name: string; size?: "sm" | "md" }) {
  return (
    <Pill icon={LogInIcon} tone="ink" size={size}>
      Out with {name}
    </Pill>
  );
}

export function ManagerRolePill() {
  return (
    <Pill icon={ShieldIcon} tone="ink" size="md">
      Manager
    </Pill>
  );
}

export function CrewRolePill({ short = false }: { short?: boolean }) {
  return (
    <Pill icon={UserIcon} tone="muted" size="md">
      {short ? "Crew" : "Crew member"}
    </Pill>
  );
}

/* ------------------------------------------------------------------ links */

export function HistoryLink({ toolId, toolCode, className }: { toolId: string; toolCode: string; className?: string }) {
  return (
    <Link
      href={`/manager/tools/${toolId}/history`}
      className={cn(
        "inline-flex min-h-target items-center gap-2 rounded-md px-2 text-base font-bold hover:bg-muted",
        className,
      )}
    >
      <HistoryIcon aria-hidden className="size-5" />
      History<span className="sr-only"> of {toolCode}</span>
    </Link>
  );
}

/* ------------------------------------------------------------------ dates */

/** "Mon Nov 23" for an ISO timestamp, in the yard's time zone. */
export function yardDay(iso: string, timeZone: string): string {
  return formatInTimeZone(iso, timeZone, "EEE MMM d");
}

/** "Nov 23" for an ISO timestamp, in the yard's time zone. */
export function yardShortDay(iso: string, timeZone: string): string {
  return formatInTimeZone(iso, timeZone, "MMM d");
}

/** "Mon Nov 23 · 4:40 PM" for an ISO timestamp, in the yard's time zone. */
export function yardDateTime(iso: string, timeZone: string): string {
  return formatInTimeZone(iso, timeZone, "EEE MMM d · h:mm a");
}

export { formatDay };

/** Tinted row/card background for overdue items. */
export const overdueTint = "bg-[color-mix(in_srgb,var(--destructive)_8%,white)]";
