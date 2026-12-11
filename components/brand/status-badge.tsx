/**
 * Status Badge: always color + icon + word (access floor). Owned by the scaffold.
 *
 * Kinds: Available, Checked out, With you, Overdue · N days, Due today,
 * Due tomorrow, Retired, Out with X.
 */
import {
  ArchiveIcon,
  CheckIcon,
  ClockIcon,
  LogInIcon,
  TriangleAlertIcon,
  UserIcon,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

export type StatusBadgeProps = { className?: string } & (
  | { kind: "available" }
  | { kind: "checked_out" }
  | { kind: "with_you" }
  | { kind: "overdue"; days: number }
  | { kind: "due_today" }
  | { kind: "due_tomorrow" }
  | { kind: "retired" }
  | { kind: "out_with"; name: string }
);

const styles = {
  available: "bg-success text-success-foreground",
  checked_out: "bg-secondary text-secondary-foreground",
  with_you: "bg-accent text-accent-foreground border-foreground",
  overdue: "bg-destructive text-destructive-foreground",
  due_today: "bg-accent text-accent-foreground border-foreground",
  due_tomorrow: "bg-background text-foreground border-foreground",
  retired: "bg-muted text-foreground border-dashed border-input",
  out_with: "bg-secondary text-secondary-foreground",
} as const;

const icons: Record<StatusBadgeProps["kind"], LucideIcon> = {
  available: CheckIcon,
  checked_out: LogInIcon,
  with_you: UserIcon,
  overdue: TriangleAlertIcon,
  due_today: ClockIcon,
  due_tomorrow: ClockIcon,
  retired: ArchiveIcon,
  out_with: UserIcon,
};

export function statusBadgeLabel(props: StatusBadgeProps): string {
  switch (props.kind) {
    case "available":
      return "Available";
    case "checked_out":
      return "Checked out";
    case "with_you":
      return "With you";
    case "overdue":
      return `Overdue · ${props.days} ${props.days === 1 ? "day" : "days"}`;
    case "due_today":
      return "Due today";
    case "due_tomorrow":
      return "Due tomorrow";
    case "retired":
      return "Retired";
    case "out_with":
      return `Out with ${props.name}`;
  }
}

export function StatusBadge(props: StatusBadgeProps) {
  const Icon = icons[props.kind];
  return (
    <span
      data-slot="status-badge"
      data-kind={props.kind}
      className={cn(
        "inline-flex h-6 w-fit shrink-0 items-center gap-1 rounded-full border-[1.5px] border-transparent px-2 text-xs font-bold whitespace-nowrap",
        styles[props.kind],
        props.className,
      )}
    >
      <Icon aria-hidden className="size-3.5" strokeWidth={2.5} />
      {statusBadgeLabel(props)}
    </span>
  );
}
