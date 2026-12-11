-- Lane B · 2/4 · helper functions, RPCs, trigger functions and triggers.
-- Additive only. PLAN.md Revision 2 §2.1–§2.2; signatures per CONTRACT.md.
-- Every function sets search_path = '' and fully qualifies public./auth.
-- objects (built-ins resolve from pg_catalog, which is always searched).
-- Grants are in 20261211000300_lane_b_rls_grants.sql.
-- Custom errors: raise exception '<CODE>' using errcode = 'P0001'.

-- ===========================================================================
-- Helpers
-- ===========================================================================

-- "Today" in the yard timezone (settled Q5: America/Denver).
create function public.yard_today()
returns date
language sql
stable
set search_path = ''
as $$
  select (now() at time zone 'America/Denver')::date;
$$;

-- True only when the person is a manager AND this JWT session was opened as
-- manager (app_sessions row for the session_id claim). A manager who signed in
-- as "Crew member", or whose session has no row, is crew (Q1).
create function public.is_manager()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.people p
    join public.app_sessions s on s.person_id = p.id
    where p.id = auth.uid()
      and p.is_manager
      and s.acting_role = 'manager'
      and s.session_id = (
        case
          when (auth.jwt() ->> 'session_id')
               ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
          then (auth.jwt() ->> 'session_id')::uuid
        end
      )
  );
$$;

create function public.my_acting_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case when public.is_manager() then 'manager' else 'crew' end;
$$;

-- Feeds the sign-in name picker. Returns nothing but these four columns.
create function public.sign_in_roster()
returns table (id uuid, display_name text, initials text, is_manager boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.display_name, p.initials, p.is_manager
  from public.people p
  order by p.display_name;
$$;

-- ===========================================================================
-- Crew RPCs
-- ===========================================================================

-- Pick list for crew. Excludes retired tools. Never returns who holds a tool
-- (story 6): status is only available | checked_out | with_you.
create function public.crew_tools(q text default '')
returns table (id uuid, code text, name text, status text)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_uid uuid := auth.uid();
  v_pattern text;
begin
  if v_uid is null then
    raise exception 'NOT_SIGNED_IN' using errcode = 'P0001';
  end if;

  -- Null-safe; escape the ilike wildcards so q is matched literally.
  v_pattern := '%'
    || replace(replace(replace(btrim(coalesce(q, '')), '\', '\\'), '%', '\%'), '_', '\_')
    || '%';

  return query
    select t.id,
           t.code,
           t.name,
           case
             when c.id is null then 'available'
             when c.person_id = v_uid then 'with_you'
             else 'checked_out'
           end::text
    from public.tools t
    left join public.checkouts c
      on c.tool_id = t.id
     and c.checked_in_at is null
    where t.retired_at is null
      and (t.name ilike v_pattern or t.code ilike v_pattern)
    order by t.code;
end;
$$;

-- Closes the caller's open checkout of a tool. Managers follow the same rule
-- (story 5): only the holder can check in.
create function public.check_in_tool(p_tool_id uuid)
returns public.checkouts
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_row public.checkouts;
begin
  if v_uid is null then
    raise exception 'NOT_SIGNED_IN' using errcode = 'P0001';
  end if;

  update public.checkouts
     set checked_in_at = now(),
         checked_in_by = v_uid
   where tool_id = p_tool_id
     and checked_in_at is null
     and person_id = v_uid
  returning * into v_row;

  if not found then
    raise exception 'NOT_YOURS' using errcode = 'P0001';
  end if;

  return v_row;
end;
$$;

-- ===========================================================================
-- Manager RPCs
-- ===========================================================================

-- Retire vs. checkout race (should-fix 10)
-- ----------------------------------------
-- retire_tool takes FOR UPDATE on the tool row. The checkout retired guard
-- (checkouts_retired_guard, below) takes FOR SHARE on the same row with
-- `retired_at is null`. FOR UPDATE and FOR SHARE conflict, so the two
-- serialize on the row:
--   * Checkout first: the uncommitted checkout holds FOR SHARE; retire_tool
--     waits on FOR UPDATE. After the checkout commits, retire_tool gets the
--     lock, and its next statement (the open-checkout check) runs with a fresh
--     READ COMMITTED snapshot (this function is VOLATILE), sees the committed
--     checkout and raises TOOL_CHECKED_OUT.
--   * Retire first: the uncommitted retire holds FOR UPDATE and has set
--     retired_at. The guard's FOR SHARE waits. After the retire commits,
--     READ COMMITTED re-checks the locked row's latest version against
--     `retired_at is null` (EvalPlanQual), the row no longer qualifies, the
--     guard finds nothing and raises TOOL_RETIRED.
-- The FK check alone would not do this: it takes FOR KEY SHARE, which does
-- not conflict with the retire's non-key UPDATE.
create function public.retire_tool(p_tool_id uuid)
returns public.tools
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_tool public.tools;
begin
  if not public.is_manager() then
    raise exception 'FORBIDDEN' using errcode = 'P0001';
  end if;

  select * into v_tool
  from public.tools
  where id = p_tool_id
  for update;

  if not found then
    raise exception 'NOT_FOUND' using errcode = 'P0001';
  end if;

  -- Idempotent: already retired → return the row unchanged.
  if v_tool.retired_at is not null then
    return v_tool;
  end if;

  if exists (
    select 1 from public.checkouts c
    where c.tool_id = p_tool_id and c.checked_in_at is null
  ) then
    raise exception 'TOOL_CHECKED_OUT' using errcode = 'P0001';
  end if;

  update public.tools
     set retired_at = now()
   where id = p_tool_id
  returning * into v_tool;

  return v_tool;
end;
$$;

-- ===========================================================================
-- People (service_role only)
-- Initials are derived here from the display name: first letter/digit of the
-- first two words, uppercased ("Alex R." → "AR", "Jordan" → "J").
-- Display names are trimmed and inner whitespace collapsed to one space.
-- Both functions take the same transaction-scoped advisory lock, so roster
-- checks and inserts never interleave (the check runs after the lock, with a
-- fresh READ COMMITTED snapshot).
-- ===========================================================================

create function public.create_first_manager(p_person_id uuid, p_display_name text)
returns public.people
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_name text;
  v_words text[];
  v_initials text;
  v_row public.people;
begin
  perform pg_advisory_xact_lock(hashtext('public.people.roster'));

  v_name := btrim(regexp_replace(coalesce(p_display_name, ''), '\s+', ' ', 'g'));
  if char_length(v_name) not between 1 and 40 then
    raise exception 'INVALID_NAME' using errcode = 'P0001';
  end if;

  -- Authoritative first-run check, inside the locked transaction (must-fix 4).
  if exists (select 1 from public.people) then
    raise exception 'ROSTER_NOT_EMPTY' using errcode = 'P0001';
  end if;

  v_words := string_to_array(v_name, ' ');
  v_initials := upper(
    coalesce(substring(v_words[1] from '[[:alnum:]]'), '')
    || coalesce(substring(v_words[2] from '[[:alnum:]]'), '')
  );
  if v_initials = '' then
    v_initials := upper(left(v_name, 1));
  end if;

  insert into public.people (id, display_name, initials, is_manager)
  values (p_person_id, v_name, v_initials, true)
  returning * into v_row;

  return v_row;
end;
$$;

create function public.add_crew_person(p_person_id uuid, p_display_name text, p_added_by uuid)
returns public.people
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_name text;
  v_words text[];
  v_initials text;
  v_constraint text;
  v_row public.people;
begin
  perform pg_advisory_xact_lock(hashtext('public.people.roster'));

  if p_added_by is null or not exists (
    select 1 from public.people p where p.id = p_added_by and p.is_manager
  ) then
    raise exception 'FORBIDDEN' using errcode = 'P0001';
  end if;

  v_name := btrim(regexp_replace(coalesce(p_display_name, ''), '\s+', ' ', 'g'));
  if char_length(v_name) not between 1 and 40 then
    raise exception 'INVALID_NAME' using errcode = 'P0001';
  end if;

  if exists (select 1 from public.people p where lower(p.display_name) = lower(v_name)) then
    raise exception 'NAME_TAKEN' using errcode = 'P0001';
  end if;

  v_words := string_to_array(v_name, ' ');
  v_initials := upper(
    coalesce(substring(v_words[1] from '[[:alnum:]]'), '')
    || coalesce(substring(v_words[2] from '[[:alnum:]]'), '')
  );
  if v_initials = '' then
    v_initials := upper(left(v_name, 1));
  end if;

  begin
    insert into public.people (id, display_name, initials, is_manager)
    values (p_person_id, v_name, v_initials, false)
    returning * into v_row;
  exception
    when unique_violation then
      get stacked diagnostics v_constraint = constraint_name;
      if v_constraint = 'people_display_name_lower_key' then
        raise exception 'NAME_TAKEN' using errcode = 'P0001';
      end if;
      raise;
  end;

  return v_row;
end;
$$;

-- ===========================================================================
-- Trigger functions (nobody gets EXECUTE; triggers fire without it)
-- ===========================================================================

-- Column lockdown for checkouts (must-fix 2). SECURITY INVOKER so that
-- current_user is the caller's role; only `authenticated` callers are forced.
-- The demo seed runs as a non-authenticated role and keeps its values.
create function public.checkouts_force_insert()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if current_user = 'authenticated' then
    new.person_id := auth.uid();
    new.checked_out_at := now();
    new.checked_in_at := null;
    new.checked_in_by := null;
    new.is_demo := false;
    if new.due_on < public.yard_today() then
      raise exception 'BAD_DATE' using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;

-- Retired guard, all callers. SECURITY DEFINER because SELECT … FOR SHARE
-- needs UPDATE privilege on tools, which `authenticated` does not have. See
-- the race note above retire_tool.
create function public.checkouts_retired_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.checked_in_at is null then
    perform 1
    from public.tools t
    where t.id = new.tool_id
      and t.retired_at is null
    for share;

    if not found then
      raise exception 'TOOL_RETIRED' using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;

-- Column lockdown for tools. Code is always normalized (trim + upper).
create function public.tools_force_insert()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.code := upper(btrim(new.code));
  new.name := btrim(new.name);
  if current_user = 'authenticated' then
    new.created_by := auth.uid();
    new.created_at := now();
    new.retired_at := null;
    new.is_demo := false;
  end if;
  return new;
end;
$$;

-- app_sessions: 'manager' only for people.is_manager.
create function public.app_sessions_manager_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.acting_role = 'manager' and not exists (
    select 1 from public.people p where p.id = new.person_id and p.is_manager
  ) then
    raise exception 'NOT_A_MANAGER' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

-- Same-timing triggers fire in name order: force first, then the guard.
create trigger checkouts_10_force_insert
  before insert on public.checkouts
  for each row execute function public.checkouts_force_insert();

create trigger checkouts_20_retired_guard
  before insert on public.checkouts
  for each row execute function public.checkouts_retired_guard();

create trigger tools_10_force_insert
  before insert on public.tools
  for each row execute function public.tools_force_insert();

create trigger app_sessions_10_manager_guard
  before insert or update on public.app_sessions
  for each row execute function public.app_sessions_manager_guard();
