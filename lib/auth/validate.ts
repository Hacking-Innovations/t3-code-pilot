/**
 * Input validation for the sign-in / account server actions (Lane B).
 * Pure functions, safe to import anywhere (no server-only deps).
 */
import type { ActingRole } from "@/lib/contracts";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Display names are 1–40 characters after trimming (matches the people.display_name check). */
export const DISPLAY_NAME_MAX = 40;

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_RE.test(value);
}

export function isActingRole(value: unknown): value is ActingRole {
  return value === "crew" || value === "manager";
}

/**
 * Trim and validate a display name. Returns the trimmed name, or null when it
 * is not a string, empty, longer than 40 characters, or contains control
 * characters (line breaks, tabs, …). Length counts code points, like Postgres char_length().
 */
export function normalizeDisplayName(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const name = value.trim();
  const length = Array.from(name).length;
  if (length < 1 || length > DISPLAY_NAME_MAX) return null;
  if (/[\u0000-\u001f\u007f]/.test(name)) return null;
  return name;
}

/** The synthetic, non-deliverable address every person's auth user gets (plan §2.5). */
export function syntheticEmail(personId: string): string {
  return `${personId}@people.invalid`;
}
