const MONTHS: Record<string, number> = {
  Jan: 0,
  Feb: 1,
  Mar: 2,
  Apr: 3,
  May: 4,
  Jun: 5,
  Jul: 6,
  Aug: 7,
  Sep: 8,
  Oct: 9,
  Nov: 10,
  Dec: 11,
};

export interface ParsedStamp {
  month: number;
  day: number;
  hour: number;
  minute: number;
}

/** "Mon Nov 23 · 4:40 PM" — the history line from yardDateTime, year omitted. */
export function parseStamp(text: string): ParsedStamp | null {
  const match = text.match(/[A-Za-z]{3}\s+([A-Za-z]{3})\s+(\d{1,2})\s+·\s+(\d{1,2}):(\d{2})\s+(AM|PM)/);
  if (!match) return null;
  const month = MONTHS[match[1]];
  if (month === undefined) return null;
  let hour = Number(match[3]);
  const minute = Number(match[4]);
  const ampm = match[5];
  if (ampm === "PM" && hour !== 12) hour += 12;
  if (ampm === "AM" && hour === 12) hour = 0;
  return { month, day: Number(match[2]), hour, minute };
}

/**
 * Absolute time for ordering. A stamp that lands more than two days ahead of `now`
 * is treated as the previous year (a December event read in January).
 */
export function stampToTime(text: string, now: Date): number | null {
  const stamp = parseStamp(text);
  if (!stamp) return null;
  const year = now.getUTCFullYear();
  const time = Date.UTC(year, stamp.month, stamp.day, stamp.hour, stamp.minute);
  if (time > now.getTime() + 2 * 24 * 60 * 60 * 1000) {
    return Date.UTC(year - 1, stamp.month, stamp.day, stamp.hour, stamp.minute);
  }
  return time;
}

/** Newest first, the order the history page renders ("Newest first"). */
export function isNewestFirst(times: readonly number[]): boolean {
  if (times.length < 2) return false;
  for (let i = 1; i < times.length; i++) {
    if (times[i] > times[i - 1]) return false;
  }
  return true;
}

export function historyMarkers(text: string): { outNow: boolean; added: boolean } {
  return { outNow: text.includes("Out now"), added: text.includes("Added to tools") };
}
