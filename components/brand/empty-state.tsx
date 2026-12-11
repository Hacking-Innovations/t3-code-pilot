/** Empty state (DS-02 "Skeleton + Empty"). Owned by the scaffold. */
import { WrenchIcon, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface EmptyStateProps {
  title: string;
  description?: ReactNode;
  icon?: LucideIcon;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({ title, description, icon: Icon = WrenchIcon, action, className }: EmptyStateProps) {
  return (
    <div data-slot="empty-state" className={cn("flex flex-col items-center gap-3 px-4 py-10 text-center", className)}>
      <span
        aria-hidden
        className="flex size-16 items-center justify-center rounded-full border-2 border-dashed border-input text-muted-foreground"
      >
        <Icon className="size-7" />
      </span>
      <h2 className="type-display-xl">{title}</h2>
      {description ? <p className="max-w-sm text-base text-muted-foreground">{description}</p> : null}
      {action ? <div className="mt-2 flex w-full max-w-sm flex-col gap-3">{action}</div> : null}
    </div>
  );
}
