import { randomInt } from "node:crypto";

/** Throwaway tool code: VF- and four digits (0000–9999). */
export function makeVfCode(n: number): string {
  if (!Number.isInteger(n) || n < 0 || n > 9999) {
    throw new Error("VF suffix must be an integer from 0 to 9999");
  }
  return `VF-${String(n).padStart(4, "0")}`;
}

export function randomVfCode(): string {
  return makeVfCode(randomInt(0, 10000));
}

/** What the manager types. The server saves the uppercased form. */
export function lowercaseCode(code: string): string {
  return code.toLowerCase();
}

export function isUpperVfCode(code: string): boolean {
  return /^VF-\d{4}$/.test(code);
}
