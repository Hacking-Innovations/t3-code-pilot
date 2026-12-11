/** PASS/FAIL lines for one verification run. Secrets are stripped before anything is printed. */

export class CheckError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CheckError";
  }
}

export function formatCheck(n: number, name: string, ok: boolean, detail?: string): string {
  const id = String(n).padStart(2, "0");
  const head = `${ok ? "PASS" : "FAIL"} ${id} ${name}`;
  return detail ? `${head} — ${detail}` : head;
}

/** Replace any secret value with a fixed token. Short strings are left alone so we don't blank ordinary words. */
export function redact(message: string, secrets: readonly string[]): string {
  let out = message;
  for (const secret of secrets) {
    if (secret.length < 8) continue;
    out = out.split(secret).join("[redacted]");
  }
  return out;
}
