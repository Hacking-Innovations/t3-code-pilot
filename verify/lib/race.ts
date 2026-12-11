export type RaceOutcome = "success" | "lost" | "other";

/** Loser copy from the checkout sheet (frame 16) or the already-out sheet (frame 10). */
export function classifyRaceText(text: string, code: string): RaceOutcome {
  if (text.includes(`${code} is checked out to you`)) return "success";
  if (text.includes("Someone just checked this out") || text.includes("Already checked out")) return "lost";
  return "other";
}

/** Exactly one success and one loss. */
export function roundIsOneWinner(a: RaceOutcome, b: RaceOutcome): boolean {
  const outcomes = [a, b];
  return outcomes.filter((item) => item === "success").length === 1 && outcomes.filter((item) => item === "lost").length === 1;
}

/** A display name inside the loser's sheet. The signed-in person's own chrome is not part of this text. */
export function holderNameIn(text: string, names: readonly string[]): string | null {
  return names.find((name) => text.includes(name)) ?? null;
}
