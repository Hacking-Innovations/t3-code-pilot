export interface RestResult {
  status: number;
  body: unknown;
  text: string;
}

export function errorText(body: unknown, text: string): string {
  if (body && typeof body === "object") {
    const record = body as Record<string, unknown>;
    const parts = [record.message, record.code, record.details, record.hint, record.error, record.error_description].filter(
      (part): part is string => typeof part === "string",
    );
    if (parts.length > 0) return parts.join(" ");
  }
  return text;
}

/** Grant, RLS, or the function's own FORBIDDEN. A 2xx body is not an error. */
export function isAccessError(status: number, body: unknown, text: string): boolean {
  if (status >= 200 && status < 300) return false;
  const blob = `${status} ${errorText(body, text)}`;
  return (
    status === 401 ||
    status === 403 ||
    /42501|permission denied|row-level security|FORBIDDEN|PGRST301/i.test(blob)
  );
}

/** check_in_tool raised NOT_YOURS (what checkinTool maps to { ok:false, code:"NOT_YOURS" }). */
export function isNotYours(status: number, body: unknown, text: string): boolean {
  if (status >= 200 && status < 300) return false;
  return /NOT_YOURS/.test(errorText(body, text));
}

/**
 * Anon has no EXECUTE. A function-body error (NOT_SIGNED_IN, P0001, …) means
 * the call was allowed to run, which is not a denial.
 */
export function isAnonExecuteDenied(status: number, body: unknown, text: string): boolean {
  if (status >= 200 && status < 300) return false;
  const blob = errorText(body, text);
  if (/NOT_SIGNED_IN|NOT_YOURS|FORBIDDEN|ROSTER_NOT_EMPTY|NOT_FOUND|23503|23505|P0001/.test(blob)) return false;
  return status === 401 || status === 403 || status === 404 || /42501|permission denied|PGRST301/i.test(blob);
}

export function isEmptyArray(body: unknown): boolean {
  return Array.isArray(body) && body.length === 0;
}

export function rowsBelongTo(body: unknown, column: "id" | "person_id", personId: string): boolean {
  if (!Array.isArray(body) || body.length === 0) return false;
  return body.every((row) => {
    if (!row || typeof row !== "object") return false;
    return (row as Record<string, unknown>)[column] === personId;
  });
}

export interface RestCall {
  method: string;
  path: string;
  body?: unknown;
}

export async function restCall(
  supabaseUrl: string,
  anonKey: string,
  jwt: string | null,
  call: RestCall,
): Promise<RestResult> {
  const headers: Record<string, string> = {
    apikey: anonKey,
    Authorization: `Bearer ${jwt ?? anonKey}`,
    Accept: "application/json",
  };
  if (call.body !== undefined) headers["Content-Type"] = "application/json";
  const response = await fetch(`${supabaseUrl}${call.path}`, {
    method: call.method,
    headers,
    body: call.body === undefined ? undefined : JSON.stringify(call.body),
  });
  const text = await response.text();
  let body: unknown = text;
  try {
    body = text ? (JSON.parse(text) as unknown) : null;
  } catch {
    body = text;
  }
  return { status: response.status, body, text };
}

export const MANAGER_VIEWS = [
  "v_who_has_what",
  "v_overdue",
  "v_tool_history",
  "v_crew",
  "v_tools_admin",
] as const;

export const ANON_RPCS = ["crew_tools", "check_in_tool", "retire_tool", "is_manager", "create_first_manager"] as const;

/** Args that must not succeed. create_first_manager is service-role only. */
export function anonRpcBody(name: (typeof ANON_RPCS)[number]): Record<string, unknown> {
  switch (name) {
    case "crew_tools":
      return { q: "" };
    case "check_in_tool":
    case "retire_tool":
      return { p_tool_id: "00000000-0000-4000-8000-000000000099" };
    case "is_manager":
      return {};
    case "create_first_manager":
      return {
        p_person_id: "00000000-0000-4000-8000-000000000099",
        p_display_name: "Verify Probe",
      };
  }
}
