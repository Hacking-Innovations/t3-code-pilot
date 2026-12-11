/**
 * Row shapes the manager screens render (Lane B, stories 7–11).
 * Plain data only, so client components can import these types without
 * pulling in lib/queries (server-only).
 */

/** One open checkout (v_who_has_what / v_overdue). */
export interface OpenCheckoutRow {
  checkoutId: string;
  toolId: string;
  toolCode: string;
  toolName: string;
  personId: string;
  personName: string;
  personInitials: string;
  /** ISO timestamp */
  checkedOutAt: string;
  /** Yard date `yyyy-MM-dd` */
  dueOn: string;
  /** 0 when not late (from the view, against yard_today()). */
  daysLate: number;
}

export type AdminToolStatus = "available" | "checked_out" | "overdue" | "retired";

/** One tool as a manager sees it (v_tools_admin). */
export interface AdminToolRow {
  id: string;
  code: string;
  name: string;
  retiredAt: string | null;
  createdAt: string;
  createdByName: string;
  status: AdminToolStatus;
  holderName: string | null;
  holderInitials: string | null;
  checkedOutAt: string | null;
  dueOn: string | null;
  daysLate: number;
  lastMovedAt: string;
  timesOut: number;
}

export type HistoryEventKind = "added" | "checked_out" | "checked_in";

/** One line of a tool's history (v_tool_history). */
export interface HistoryEvent {
  event: HistoryEventKind;
  /** ISO timestamp */
  eventAt: string;
  actorName: string;
  actorInitials: string;
  checkoutId: string | null;
  dueOn: string | null;
  /** The checked_out event of the checkout that is still open. */
  isOpen: boolean;
}

/** One crew list row (v_crew). */
export interface CrewRow {
  id: string;
  displayName: string;
  initials: string;
  isManager: boolean;
  /** 'Manager + Crew member' | 'Crew member' */
  roleLabel: string;
}
