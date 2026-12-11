/**
 * A tiny in-memory stand-in for the user's Supabase session client, enough for
 * getSession() / requireManager() (the REAL ones from lib/auth) and the manager
 * queries/actions. Records every table and RPC it is asked for.
 */
type Row = Record<string, unknown>;
type Result = { data: unknown; error: { code?: string; message?: string } | null; count?: number | null };

export interface FakeDbOptions {
  /** auth.uid() of the JWT; null = signed out. */
  sub: string | null;
  /** What my_acting_role() returns for this session. */
  actingRole: "crew" | "manager";
  tables?: Record<string, Row[]>;
  rpc?: Record<string, (args: Record<string, unknown> | undefined) => Result>;
  /** Result of an insert into a table (default: echo the payload back with an id). */
  onInsert?: (table: string, payload: Row) => Result;
}

export interface FakeCalls {
  from: string[];
  rpc: string[];
  inserts: { table: string; payload: Row }[];
}

export function createFakeSupabase(options: FakeDbOptions) {
  const calls: FakeCalls = { from: [], rpc: [], inserts: [] };
  const tables = options.tables ?? {};

  function builder(table: string) {
    let rows: Row[] = [...(tables[table] ?? [])];
    let insertPayload: Row | null = null;
    let countMode = false;

    const run = (): Result => {
      if (insertPayload) {
        return options.onInsert
          ? options.onInsert(table, insertPayload)
          : { data: { id: "00000000-0000-4000-8000-000000000999", retired_at: null, created_at: "2026-11-30T15:00:00Z", ...insertPayload }, error: null };
      }
      if (countMode) return { data: null, error: null, count: rows.length };
      return { data: rows, error: null };
    };

    const api = {
      select(_columns?: string, opts?: { count?: string; head?: boolean }) {
        if (opts?.count) countMode = true;
        return api;
      },
      insert(payload: Row) {
        insertPayload = payload;
        calls.inserts.push({ table, payload });
        return api;
      },
      eq(column: string, value: unknown) {
        rows = rows.filter((row) => row[column] === value);
        return api;
      },
      order() {
        return api;
      },
      limit() {
        return api;
      },
      async single(): Promise<Result> {
        const result = run();
        if (result.error) return result;
        const data = Array.isArray(result.data) ? (result.data[0] ?? null) : result.data;
        return data ? { data, error: null } : { data: null, error: { code: "PGRST116", message: "no rows" } };
      },
      async maybeSingle(): Promise<Result> {
        const result = run();
        if (result.error) return result;
        const data = Array.isArray(result.data) ? (result.data[0] ?? null) : result.data;
        return { data, error: null };
      },
      then<T>(resolve: (value: Result) => T, reject?: (reason: unknown) => T) {
        return Promise.resolve(run()).then(resolve, reject);
      },
    };
    return api;
  }

  const client = {
    auth: {
      async getClaims() {
        return options.sub
          ? { data: { claims: { sub: options.sub, session_id: "11111111-1111-4111-8111-111111111111" } }, error: null }
          : { data: null, error: null };
      },
    },
    from(table: string) {
      calls.from.push(table);
      return builder(table);
    },
    async rpc(name: string, args?: Record<string, unknown>): Promise<Result> {
      calls.rpc.push(name);
      if (name === "my_acting_role") return { data: options.actingRole, error: null };
      const handler = options.rpc?.[name];
      if (handler) return handler(args);
      if (name === "yard_today") return { data: "2026-11-30", error: null };
      return { data: null, error: { code: "PGRST202", message: "unknown rpc" } };
    },
  };

  return { client, calls };
}

/* ------------------------------------------------------------ demo fixtures (frames M02–M11) */

export const JORDAN = "aaaaaaaa-0000-4000-8000-000000000001";
export const ALEX = "aaaaaaaa-0000-4000-8000-000000000002";
export const SAM = "aaaaaaaa-0000-4000-8000-000000000003";

export const TOOL = {
  CD07: "bbbbbbbb-0000-4000-8000-000000000001",
  HD05: "bbbbbbbb-0000-4000-8000-000000000002",
  PT04: "bbbbbbbb-0000-4000-8000-000000000003",
  LL03: "bbbbbbbb-0000-4000-8000-000000000004",
  ID08: "bbbbbbbb-0000-4000-8000-000000000005",
  IW12: "bbbbbbbb-0000-4000-8000-000000000006",
  HS02: "bbbbbbbb-0000-4000-8000-000000000007",
  OM01: "bbbbbbbb-0000-4000-8000-000000000008",
};

const people = [
  { id: JORDAN, display_name: "Jordan P.", initials: "JP" },
  { id: ALEX, display_name: "Alex R.", initials: "AR" },
  { id: SAM, display_name: "Sam K.", initials: "SK" },
];

function open(id: string, tool: string, code: string, name: string, person: (typeof people)[number], out: string, due: string, late: number) {
  return {
    checkout_id: `cccccccc-0000-4000-8000-00000000000${id}`,
    tool_id: tool,
    tool_code: code,
    tool_name: name,
    person_id: person.id,
    person_name: person.display_name,
    person_initials: person.initials,
    checked_out_at: out,
    due_on: due,
    days_late: late,
  };
}

const whoHasWhat = [
  open("1", TOOL.CD07, "CD-07", "Cordless drill", people[1], "2026-11-23T15:00:00Z", "2026-11-27", 3),
  open("2", TOOL.HD05, "HD-05", "Hammer drill", people[2], "2026-11-24T15:00:00Z", "2026-11-28", 2),
  open("3", TOOL.PT04, "PT-04", "Pipe threader", people[2], "2026-11-25T14:12:00Z", "2026-12-01", 0),
  open("4", TOOL.LL03, "LL-03", "Laser level", people[0], "2026-11-26T15:00:00Z", "2026-12-03", 0),
  open("5", TOOL.ID08, "ID-08", "Impact driver", people[2], "2026-11-30T15:00:00Z", "2026-12-04", 0),
];

function tool(id: string, code: string, name: string, status: string, extra: Row = {}) {
  return {
    id,
    code,
    name,
    retired_at: status === "retired" ? "2026-09-14T15:00:00Z" : null,
    created_at: "2026-11-09T17:02:00Z",
    created_by: JORDAN,
    created_by_name: "Jordan P.",
    status,
    holder_id: null,
    holder_name: null,
    holder_initials: null,
    checked_out_at: null,
    due_on: null,
    days_late: 0,
    last_moved_at: "2026-11-27T15:00:00Z",
    times_out: 0,
    ...extra,
  };
}

const toolsAdmin = [
  tool(TOOL.CD07, "CD-07", "Cordless drill", "overdue", { holder_name: "Alex R.", holder_initials: "AR", due_on: "2026-11-27", days_late: 3, times_out: 1 }),
  tool(TOOL.HS02, "HS-02", "Hole saw kit", "available"),
  tool(TOOL.IW12, "IW-12", "Impact wrench", "available"),
  tool(TOOL.LL03, "LL-03", "Laser level", "checked_out", { holder_name: "Jordan P.", holder_initials: "JP", due_on: "2026-12-03", times_out: 1 }),
  tool(TOOL.PT04, "PT-04", "Pipe threader", "checked_out", {
    holder_name: "Sam K.",
    holder_initials: "SK",
    checked_out_at: "2026-11-25T14:12:00Z",
    due_on: "2026-12-01",
    times_out: 3,
  }),
  tool(TOOL.OM01, "OM-01", "Old multimeter", "retired"),
];

function ev(event: string, at: string, actor: (typeof people)[number], extra: Row = {}) {
  return {
    tool_id: TOOL.PT04,
    event,
    event_at: at,
    actor_id: actor.id,
    actor_name: actor.display_name,
    actor_initials: actor.initials,
    checkout_id: null,
    due_on: null,
    is_open: false,
    ...extra,
  };
}

const history = [
  ev("added", "2026-11-09T17:02:00Z", people[0]),
  ev("checked_out", "2026-11-16T14:05:00Z", people[1], { checkout_id: "c1", due_on: "2026-11-17" }),
  ev("checked_in", "2026-11-17T22:20:00Z", people[1], { checkout_id: "c1" }),
  ev("checked_out", "2026-11-19T13:55:00Z", people[0], { checkout_id: "c2", due_on: "2026-11-23" }),
  ev("checked_in", "2026-11-23T23:40:00Z", people[0], { checkout_id: "c2" }),
  ev("checked_out", "2026-11-25T14:12:00Z", people[2], { checkout_id: "c3", due_on: "2026-12-01", is_open: true }),
  { ...ev("added", "2026-10-30T17:00:00Z", people[0]), tool_id: TOOL.HS02 },
];

const crew = [
  { id: ALEX, display_name: "Alex R.", initials: "AR", is_manager: false, role_label: "Crew member", created_at: "2026-11-01T00:00:00Z" },
  { id: JORDAN, display_name: "Jordan P.", initials: "JP", is_manager: true, role_label: "Manager + Crew member", created_at: "2026-11-01T00:00:00Z" },
  { id: SAM, display_name: "Sam K.", initials: "SK", is_manager: false, role_label: "Crew member", created_at: "2026-11-01T00:00:00Z" },
];

/** Full demo dataset. The v_* rows are what a MANAGER session would see. */
export function demoTables(): Record<string, Row[]> {
  return {
    people: people.map((p) => ({ ...p, is_manager: p.id === JORDAN })),
    v_who_has_what: whoHasWhat,
    v_overdue: whoHasWhat.filter((row) => row.days_late > 0),
    v_tools_admin: toolsAdmin,
    v_tool_history: history,
    v_crew: crew,
    tools: toolsAdmin.map(({ id, code, name, retired_at, created_at }) => ({ id, code, name, retired_at, created_at })),
  };
}
