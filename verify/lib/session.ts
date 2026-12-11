/**
 * Pull the Supabase session JWT out of browser cookies.
 * @supabase/ssr stores `sb-<project-ref>-auth-token`, chunked as `.0`, `.1`, …
 * when the value is long, and prefixes the JSON session with `base64-`.
 */

export interface CookiePair {
  name: string;
  value: string;
}

const BASE64_PREFIX = "base64-";

export function projectRef(supabaseUrl: string): string {
  const hostname = new URL(supabaseUrl).hostname;
  return hostname.split(".")[0] ?? hostname;
}

export function authCookieKey(supabaseUrl: string): string {
  return `sb-${projectRef(supabaseUrl)}-auth-token`;
}

export function base64UrlDecode(value: string): string {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/");
  const pad = padded.length % 4 === 0 ? "" : "=".repeat(4 - (padded.length % 4));
  return Buffer.from(padded + pad, "base64").toString("utf8");
}

export function base64UrlEncode(value: string): string {
  return Buffer.from(value, "utf8").toString("base64url");
}

/** Join `key` or `key.0` + `key.1` + … into one cookie value. */
export function combineCookie(cookies: readonly CookiePair[], key: string): string | null {
  const chunks = cookies.filter((cookie) => cookie.name === key || cookie.name.startsWith(`${key}.`));
  if (chunks.length === 0) return null;
  const indexed = chunks.filter((cookie) => cookie.name !== key);
  if (indexed.length > 0) {
    return indexed
      .slice()
      .sort((a, b) => Number(a.name.slice(key.length + 1)) - Number(b.name.slice(key.length + 1)))
      .map((cookie) => cookie.value)
      .join("");
  }
  return chunks[0]?.value ?? null;
}

export function decodeStoredSession(value: string): string {
  let current = value;
  if (current.startsWith(BASE64_PREFIX)) {
    current = base64UrlDecode(current.slice(BASE64_PREFIX.length));
  }
  try {
    const decoded = decodeURIComponent(current);
    if (decoded !== current) current = decoded;
  } catch {
    // The value was not URI-encoded.
  }
  return current;
}

export function accessTokenFromStored(value: string): string | null {
  const text = decodeStoredSession(value);
  if (text.startsWith("eyJ")) return text;
  try {
    const parsed = JSON.parse(text) as { access_token?: unknown };
    return typeof parsed.access_token === "string" && parsed.access_token.length > 0 ? parsed.access_token : null;
  } catch {
    return null;
  }
}

export function accessTokenFromCookies(cookies: readonly CookiePair[], supabaseUrl: string): string | null {
  const key = authCookieKey(supabaseUrl);
  const direct = combineCookie(cookies, key);
  if (direct) {
    const token = accessTokenFromStored(direct);
    if (token) return token;
  }
  // Fall back to any sb-*-auth-token cookie if the project ref guess misses.
  const names = new Set(
    cookies
      .map((cookie) => cookie.name.replace(/\.\d+$/, ""))
      .filter((name) => /^sb-.+-auth-token$/.test(name)),
  );
  for (const name of names) {
    if (name === key) continue;
    const value = combineCookie(cookies, name);
    if (!value) continue;
    const token = accessTokenFromStored(value);
    if (token) return token;
  }
  return null;
}

/** JWT `sub` (the person id). Returns null when the token is not a JWT. */
export function jwtSub(token: string): string | null {
  const part = token.split(".")[1];
  if (!part) return null;
  try {
    const payload = JSON.parse(base64UrlDecode(part)) as { sub?: unknown };
    return typeof payload.sub === "string" ? payload.sub : null;
  } catch {
    return null;
  }
}

/** Test helper: the `base64-` form @supabase/ssr writes. */
export function encodeSessionCookie(session: { access_token: string }): string {
  return BASE64_PREFIX + base64UrlEncode(JSON.stringify(session));
}
