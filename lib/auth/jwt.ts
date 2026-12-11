/**
 * Read the `session_id` claim from an access token (Lane B, plan §2.5 step 3).
 *
 * The token is decoded WITHOUT verifying its signature. That is only safe
 * because the caller got it straight from GoTrue over HTTPS a moment earlier
 * (the verifyOtp response in the signIn action). Never use this on a token
 * that came from the browser — use supabase.auth.getClaims() for that.
 */
import { isUuid } from "./validate";

export function readSessionIdUnverified(accessToken: string): string | null {
  const parts = accessToken.split(".");
  if (parts.length !== 3 || !parts[1]) return null;
  try {
    const payload: unknown = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
    if (!payload || typeof payload !== "object") return null;
    const sessionId = (payload as Record<string, unknown>).session_id;
    return isUuid(sessionId) ? sessionId : null;
  } catch {
    return null;
  }
}
