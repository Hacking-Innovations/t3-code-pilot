/** Due Badge for My tools: Overdue · N days, Due today, Due tomorrow, or "Due Dec 2" (frames 09, 30, 37). */
import { LogInIcon } from "lucide-react";
import { StatusBadge } from "@/components/brand/status-badge";
import type { DueState } from "./logic";

export function DueBadge({ state }: { state: DueState }) {
  switch (state.kind) {
    case "overdue":
      return <StatusBadge kind="overdue" days={state.days} />;
    case "due_today":
      return <StatusBadge kind="due_today" />;
    case "due_tomorrow":
      return <StatusBadge kind="due_tomorrow" />;
    case "due_on":
      // Same look as the "Checked out" Badge, with the due day as the word.
      return (
        <span
          data-slot="status-badge"
          data-kind="due_on"
          className="inline-flex h-6 w-fit shrink-0 items-center gap-1 rounded-full border-[1.5px] border-transparent bg-secondary px-2 text-xs font-bold whitespace-nowrap text-secondary-foreground"
        >
          <LogInIcon aria-hidden className="size-3.5" strokeWidth={2.5} />
          {state.label}
        </span>
      );
  }
}
