/**
 * Yard-timezone date helpers. All "today" / "overdue" math in the app goes
 * through here (or the DB's yard_today()), never the browser's local zone.
 * Owned by the scaffold.
 */
import { differenceInCalendarDays, format, parseISO } from "date-fns";
import { formatInTimeZone } from "date-fns-tz";

/** Settled (Q5). YARD_TIMEZONE is read on the server only; clients use the default. */
export const YARD_TIME_ZONE = process.env.YARD_TIMEZONE || "America/Denver";

/** Today's date in the yard, as `yyyy-MM-dd`. */
export function yardToday(now: Date = new Date()): string {
  return formatInTimeZone(now, YARD_TIME_ZONE, "yyyy-MM-dd");
}

/** Days past due (0 when not late). `dueOn` and `today` are `yyyy-MM-dd`. */
export function daysLate(dueOn: string, today: string = yardToday()): number {
  return Math.max(0, differenceInCalendarDays(parseISO(today), parseISO(dueOn)));
}

/** Days until due: 0 = due today, 1 = due tomorrow, negative = late. */
export function daysUntilDue(dueOn: string, today: string = yardToday()): number {
  return differenceInCalendarDays(parseISO(dueOn), parseISO(today));
}

/** True when the date is before today in the yard. */
export function isOverdue(dueOn: string, today: string = yardToday()): boolean {
  return daysLate(dueOn, today) > 0;
}

/** "Wed Dec 2" from a `yyyy-MM-dd` yard date. */
export function formatDay(dateOnly: string): string {
  return format(parseISO(dateOnly), "EEE MMM d");
}

/** "Mon Nov 23 · 4:40 PM" from an ISO timestamp, shown in yard time. */
export function formatDateTime(iso: string | Date): string {
  return formatInTimeZone(iso, YARD_TIME_ZONE, "EEE MMM d · h:mm a");
}

/** "Nov – Dec 2026"-style month label helper for calendars: "Dec 2026". */
export function formatMonth(dateOnly: string): string {
  return format(parseISO(dateOnly), "MMM yyyy");
}

/** Convert a picked calendar Date (local midnight) to a `yyyy-MM-dd` string. */
export function toDateOnly(date: Date): string {
  return format(date, "yyyy-MM-dd");
}
