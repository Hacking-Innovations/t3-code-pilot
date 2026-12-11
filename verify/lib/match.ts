/** Same match rule as crew Find (name, code, or code typed without the dash). */
export function rowMatchesQuery(row: { code: string; name: string }, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const compact = q.replace(/[\s-]/g, "");
  const code = row.code.toLowerCase();
  const name = row.name.toLowerCase();
  return name.includes(q) || code.includes(q) || (compact.length > 0 && code.replace("-", "").includes(compact));
}

export function unexpectedCodes(actual: readonly string[], allowed: readonly string[]): string[] {
  const ok = new Set(allowed);
  return actual.filter((code) => !ok.has(code));
}

export const NOTHING_CHECKED_OUT = "Nothing checked out";

/**
 * The empty My tools copy is asserted only when the list has no cards.
 * A non-empty list is a different assertion (whose tools, which badge).
 */
export function emptyMyToolsOk(cardCount: number, emptyText: string | null): { observed: boolean; ok: boolean } {
  if (cardCount > 0) return { observed: false, ok: true };
  return { observed: true, ok: Boolean(emptyText?.includes(NOTHING_CHECKED_OUT)) };
}

export function fitsWidth(scrollWidth: number, innerWidth: number): boolean {
  return scrollWidth <= innerWidth;
}

const CODE_RE = /\b[A-Z]{1,4}-\d{1,4}\b/g;

export function codesInText(text: string): string[] {
  return text.match(CODE_RE) ?? [];
}

/** One tool code per who-has-what row. Returns the set of codes found. */
export function codesFromRows(rowTexts: readonly string[]): string[] {
  const found: string[] = [];
  for (const row of rowTexts) {
    const codes = codesInText(row);
    if (codes[0]) found.push(codes[0]);
  }
  return found;
}

export function sameCodeSet(actual: readonly string[], expected: readonly string[]): boolean {
  if (actual.length !== expected.length) return false;
  const want = new Set(expected);
  return actual.every((code) => want.has(code));
}

export function onlyPersonRows(rowTexts: readonly string[], person: string, others: readonly string[]): boolean {
  if (rowTexts.length === 0) return false;
  return rowTexts.every((row) => row.includes(person) && others.every((name) => !row.includes(name)));
}

export function sidebarBadgeCount(text: string): number | null {
  const nums = text.match(/\d+/g);
  if (!nums || nums.length === 0) return null;
  return Number(nums[0]);
}

export const DAYS_LATE = /\d+\s+days?\s+late/i;

export function rowIsDaysLate(text: string): boolean {
  return DAYS_LATE.test(text);
}
