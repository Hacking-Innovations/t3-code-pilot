/**
 * Pure helpers for the crew screens (Lane A). No React, no server imports,
 * so they are unit-tested directly in tests/crew.
 */
import { daysLate, daysUntilDue, formatDay, YARD_TIME_ZONE } from "@/lib/dates";
import { formatInTimeZone } from "date-fns-tz";
import type {
  ActingRole,
  CheckinErrorCode,
  RosterPerson,
  SignInErrorCode,
  ToolListItem,
} from "@/lib/contracts";

/* ------------------------------------------------------------------ Find */

/** Case-insensitive match on tool name or code. Blank query keeps everything. */
export function filterTools(tools: ToolListItem[], query: string): ToolListItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return tools;
  // Also match codes typed without the dash ("iw12" → IW-12).
  const compact = q.replace(/[\s-]/g, "");
  return tools.filter((t) => {
    const name = t.name.toLowerCase();
    const code = t.code.toLowerCase();
    return name.includes(q) || code.includes(q) || (compact.length > 0 && code.replace("-", "").includes(compact));
  });
}

/** Split for the pick list: available first, then everything that's out (with you first). */
export function groupTools(tools: ToolListItem[]): { available: ToolListItem[]; out: ToolListItem[] } {
  const available = tools.filter((t) => t.status === "available");
  const out = tools
    .filter((t) => t.status !== "available")
    .sort((a, b) => Number(b.status === "with_you") - Number(a.status === "with_you"));
  return { available, out };
}

/** "2 matches for “imp”" */
export function matchesLabel(count: number, query: string): string {
  return `${count} ${count === 1 ? "match" : "matches"} for “${query.trim()}”`;
}

/** "9:32 AM" in yard time. */
export function formatClock(iso: string): string {
  return formatInTimeZone(iso, YARD_TIME_ZONE, "h:mm a");
}

/* -------------------------------------------------------------- Check out */

/** Check out button: disabled until a date is picked and while saving or offline. */
export function checkoutButtonState(opts: {
  dueOn: string | null;
  toolCode: string;
  pending: boolean;
  online: boolean;
  failed: boolean;
}): { disabled: boolean; label: string } {
  if (opts.pending) return { disabled: true, label: "Checking out…" };
  if (!opts.dueOn) return { disabled: true, label: "Check out" };
  if (opts.failed) return { disabled: !opts.online, label: "Try again" };
  return { disabled: !opts.online, label: `Check out ${opts.toolCode}` };
}

/** True for days before today in the yard (they can't be picked). */
export function isPastDay(day: string, today: string): boolean {
  return day < today;
}

/** "2 days" / "today" / "tomorrow" after the picked due date. */
export function dueInLabel(dueOn: string, today: string): string {
  const n = daysUntilDue(dueOn, today);
  if (n <= 0) return "today";
  if (n === 1) return "tomorrow";
  return `${n} days`;
}

/* --------------------------------------------------------------- My tools */

export type DueState =
  | { kind: "overdue"; days: number }
  | { kind: "due_today" }
  | { kind: "due_tomorrow" }
  | { kind: "due_on"; label: string };

export function dueState(dueOn: string, today: string): DueState {
  const late = daysLate(dueOn, today);
  if (late > 0) return { kind: "overdue", days: late };
  const until = daysUntilDue(dueOn, today);
  if (until === 0) return { kind: "due_today" };
  if (until === 1) return { kind: "due_tomorrow" };
  // "Due Dec 2"
  return { kind: "due_on", label: `Due ${formatDay(dueOn).replace(/^\w+ /, "")}` };
}

/** "today" or "Mon Nov 30" for when the tool went out (yard time). */
export function outSinceLabel(checkedOutAt: string, today: string): string {
  const day = formatInTimeZone(checkedOutAt, YARD_TIME_ZONE, "yyyy-MM-dd");
  return day === today ? "today" : formatDay(day);
}

export function checkinErrorCopy(code: CheckinErrorCode): { title: string; description: string; retry: boolean } {
  switch (code) {
    case "NOT_YOURS":
      return {
        title: "This tool isn't checked out to you",
        description: "Only the person who has it can check it in. Nothing changed.",
        retry: false,
      };
    case "NOT_SIGNED_IN":
      return {
        title: "You're signed out",
        description: "Sign in again, then check it in. Nothing changed.",
        retry: false,
      };
    default:
      return {
        title: "Check-in didn't save",
        description: "Nothing changed. Check your signal and try again.",
        retry: true,
      };
  }
}

/* ---------------------------------------------------------------- Sign in */

export interface SignInErrors {
  person?: string;
  role?: string;
  /** Alert shown above the form. */
  alert?: { title: string; description: string };
}

export function roleLabel(person: Pick<RosterPerson, "isManager">): string {
  return person.isManager ? "Manager and crew" : "Crew member";
}

/** Client-side check before calling signIn(). The server re-checks everything. */
export function validateSignIn(
  personId: string | null | undefined,
  role: ActingRole | null | undefined,
  roster: RosterPerson[],
): SignInErrors {
  const person = personId ? roster.find((p) => p.id === personId) : undefined;
  if (!person) {
    return {
      person: "Pick your name.",
      alert: { title: "Pick your name", description: "Choose a name from the list, then sign in." },
    };
  }
  if (role !== "crew" && role !== "manager") {
    return {
      role: "Pick how you're signing in.",
      alert: { title: "Pick a role", description: "Choose Crew member or Manager, then sign in." },
    };
  }
  if (role === "manager" && !person.isManager) {
    return notAManager(person.displayName);
  }
  return {};
}

function notAManager(name: string): SignInErrors {
  return {
    role: "Pick Crew member.",
    alert: { title: "That's not a manager sign-in", description: `${name} isn't a manager. Pick Crew member.` },
  };
}

export function signInErrorCopy(code: SignInErrorCode, displayName?: string): SignInErrors {
  switch (code) {
    case "NOT_A_MANAGER":
      return notAManager(displayName ?? "That person");
    case "PERSON_NOT_FOUND":
      return {
        person: "Pick your name.",
        alert: { title: "We couldn't find that name", description: "Pick your name from the list, then sign in." },
      };
    case "ROSTER_NOT_EMPTY":
      return { alert: { title: "Someone already set this up", description: "Pick your name." } };
    case "INVALID_NAME":
      return { person: "Type your name.", alert: { title: "Type your name", description: "Use 1 to 40 characters." } };
    default:
      return {
        alert: { title: "Sign-in didn't work", description: "Nothing changed. Check your signal and try again." },
      };
  }
}

/** First run: the typed name, trimmed. Returns an error string or null. */
export function validateFirstRunName(name: string): string | null {
  const trimmed = name.trim();
  if (trimmed.length === 0) return "Type your name.";
  if (trimmed.length > 40) return "Keep it under 40 characters.";
  return null;
}
