/**
 * One tool on My tools (frames 09, 17, 30, 37; story 4).
 * Overdue variant: red edge, "Overdue · N days" Badge, "Was due …" in red,
 * and a yellow (primary) Check in button.
 */
import type { ReactNode } from "react";
import { ToolTag } from "@/components/brand/tool-tag";
import type { MyCheckout } from "@/lib/contracts";
import { formatDay } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { DueBadge } from "./due-badge";
import { dueState } from "./logic";

export interface MyToolCardProps {
  checkout: MyCheckout;
  /** Yard today, `yyyy-MM-dd`. */
  today: string;
  /** The check-in control (CheckinDialog). */
  action?: ReactNode;
}

export function MyToolCard({ checkout, today, action }: MyToolCardProps) {
  const state = dueState(checkout.dueOn, today);
  const overdue = state.kind === "overdue";
  return (
    <article
      data-slot="my-tool-card"
      data-overdue={overdue || undefined}
      aria-label={`${checkout.toolCode} ${checkout.toolName}`}
      className={cn(
        "relative flex flex-col gap-3 overflow-hidden rounded-xl border-2 py-4 pr-4 pl-7",
        overdue ? "border-destructive" : "border-foreground",
      )}
    >
      <span aria-hidden className={cn("absolute inset-y-0 left-0 w-2.5", overdue ? "bg-destructive" : "bg-foreground")} />
      <div className="flex items-start justify-between gap-3">
        <ToolTag code={checkout.toolCode} size="md" className="h-9 text-lg" />
        <DueBadge state={state} />
      </div>
      <div className="flex flex-col gap-1">
        <h2 className="text-xl leading-tight font-bold">{checkout.toolName}</h2>
        {overdue ? (
          <p className="text-base font-bold text-destructive">Was due {formatDay(checkout.dueOn)}</p>
        ) : (
          <p className="text-base text-muted-foreground">Due back {formatDay(checkout.dueOn)}</p>
        )}
      </div>
      {action ? <div className="pt-1">{action}</div> : null}
    </article>
  );
}
