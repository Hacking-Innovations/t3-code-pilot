-- Lane B · 1/4 · tables, constraints, indexes, RLS switched on.
-- Additive only. PLAN.md Revision 2 §2.1, CONTRACT.md.

-- ---------------------------------------------------------------------------
-- Default privileges (owner = the migration role, `postgres`).
-- Supabase grants anon/authenticated ALL on new tables and EXECUTE on new
-- functions in `public` through per-schema default privileges; take those back.
-- NOTE: PUBLIC's EXECUTE on functions is a *global* Postgres default, which a
-- per-schema `alter default privileges` cannot remove (see the ALTER DEFAULT
-- PRIVILEGES docs). The statement below is kept because §2.2 asks for it, but
-- the real lockdown is the explicit per-function `revoke … from public, anon,
-- authenticated` in 20261211000300_lane_b_rls_grants.sql. Every new function
-- in `public` must keep doing that.
-- ---------------------------------------------------------------------------
alter default privileges in schema public revoke execute on functions from public;
alter default privileges in schema public revoke execute on functions from anon, authenticated;
alter default privileges in schema public revoke all on tables from anon;

-- ---------------------------------------------------------------------------
-- people: one row per person who can sign in. id = auth.users.id.
-- ---------------------------------------------------------------------------
create table public.people (
  id uuid primary key references auth.users (id) on delete restrict,
  display_name text not null,
  initials text not null,
  is_manager boolean not null default false,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  constraint people_display_name_check
    check (char_length(display_name) between 1 and 40 and display_name = btrim(display_name)),
  constraint people_initials_check
    check (char_length(initials) between 1 and 3)
);

create unique index people_display_name_lower_key on public.people (lower(display_name));

comment on table public.people is 'One row per person who can sign in; id = auth.users.id. Written only by service_role via create_first_manager / add_crew_person.';

-- ---------------------------------------------------------------------------
-- app_sessions: acting role per JWT session (session_id claim).
-- ---------------------------------------------------------------------------
create table public.app_sessions (
  session_id uuid primary key,
  person_id uuid not null references public.people (id),
  acting_role text not null,
  created_at timestamptz not null default now(),
  constraint app_sessions_acting_role_check check (acting_role in ('crew', 'manager'))
);

create index app_sessions_person_id_idx on public.app_sessions (person_id);

comment on table public.app_sessions is 'Acting role per sign-in session, keyed by the JWT session_id claim. service_role only. No row = crew.';

-- ---------------------------------------------------------------------------
-- tools
-- ---------------------------------------------------------------------------
create table public.tools (
  id uuid primary key default gen_random_uuid(),
  code text not null,
  name text not null,
  retired_at timestamptz,
  created_by uuid not null references public.people (id),
  created_at timestamptz not null default now(),
  is_demo boolean not null default false,
  constraint tools_code_check check (code ~ '^[A-Z]{1,4}-[0-9]{1,4}$'),
  constraint tools_name_check check (char_length(btrim(name)) between 1 and 60)
);

create unique index tools_code_upper_key on public.tools (upper(code));

comment on table public.tools is 'Tools in the yard. retired_at null = active. Retire only via retire_tool().';

-- ---------------------------------------------------------------------------
-- checkouts: one row per check-out; check-in closes the row.
-- ---------------------------------------------------------------------------
create table public.checkouts (
  id uuid primary key default gen_random_uuid(),
  tool_id uuid not null references public.tools (id),
  person_id uuid not null default auth.uid() references public.people (id),
  checked_out_at timestamptz not null default now(),
  due_on date not null,
  checked_in_at timestamptz,
  checked_in_by uuid references public.people (id),
  is_demo boolean not null default false,
  constraint checkouts_due_on_check
    check (due_on >= (checked_out_at at time zone 'America/Denver')::date),
  constraint checkouts_checked_in_by_needs_checked_in_at
    check (checked_in_by is null or checked_in_at is not null)
);

-- Race guard (the core invariant): at most one open checkout per tool.
-- The loser of two simultaneous inserts gets SQLSTATE 23505 on this index name.
create unique index checkouts_one_open_per_tool on public.checkouts (tool_id) where checked_in_at is null;

create index checkouts_person_open_idx on public.checkouts (person_id) where checked_in_at is null;
create index checkouts_tool_id_checked_out_at_idx on public.checkouts (tool_id, checked_out_at);

comment on table public.checkouts is 'One row per check-out; check-in (check_in_tool) closes the row. authenticated may insert (tool_id, due_on) only.';

-- ---------------------------------------------------------------------------
-- RLS on every table (policies in 20261211000300_lane_b_rls_grants.sql).
-- ---------------------------------------------------------------------------
alter table public.people enable row level security;
alter table public.app_sessions enable row level security;
alter table public.tools enable row level security;
alter table public.checkouts enable row level security;
