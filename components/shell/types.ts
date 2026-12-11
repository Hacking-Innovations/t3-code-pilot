import type { Session } from "@/lib/contracts";

/** Badge counts shown in the nav. Optional: lanes feed them through the (app) layout. */
export interface ShellCounts {
  myTools?: number;
  overdue?: number;
}

export interface ShellProps {
  session: Session;
  counts?: ShellCounts;
}
