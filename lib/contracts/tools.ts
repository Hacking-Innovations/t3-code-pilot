/** Shared contract. Owned by the scaffold; lanes code against it and never edit it. */

/** Status from crew_tools(). Never carries who holds a tool (story 6). */
export type ToolStatus = "available" | "checked_out" | "with_you";

/** One row of crew Find (crew_tools()). */
export interface ToolListItem {
  id: string;
  code: string;
  name: string;
  status: ToolStatus;
}

/** One open checkout on My tools (the caller's own rows only). */
export interface MyCheckout {
  id: string;
  toolId: string;
  toolCode: string;
  toolName: string;
  /** ISO timestamp */
  checkedOutAt: string;
  /** Yard date, `yyyy-MM-dd` */
  dueOn: string;
}

/** A checkouts row as the app sees it. */
export interface Checkout {
  id: string;
  toolId: string;
  personId: string;
  /** ISO timestamp */
  checkedOutAt: string;
  /** Yard date, `yyyy-MM-dd` */
  dueOn: string;
  /** ISO timestamp, null while still out */
  checkedInAt: string | null;
}

/** A tools row as a manager sees it. */
export interface Tool {
  id: string;
  code: string;
  name: string;
  /** ISO timestamp, null = active */
  retiredAt: string | null;
  createdAt: string;
}

/** A crew list row (v_crew). */
export interface CrewPerson {
  id: string;
  displayName: string;
  initials: string;
  isManager: boolean;
}
