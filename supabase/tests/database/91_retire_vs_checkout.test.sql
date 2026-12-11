-- Lane B pgTAP · 91 · retire a tool while a checkout is in flight, and the
-- reverse (should-fix 10). A retired tool never ends up with an open checkout.
--
-- Uses dblink with real, separate connections, so it CANNOT run inside one
-- rolled-back transaction: the rows it creates are committed. It therefore
--   * runs only on an empty roster (skips with a diag otherwise), and
--   * deletes exactly the rows it created at the end, also on failure.
-- DELETE is allowed ONLY in these local throwaway concurrency test files
-- (90_*, 91_*). Never in migrations, app code, or against demo/live.
--
-- Connection string: by default the server's own address as the test session
-- sees it (inet_server_addr()/inet_server_port(), falling back to
-- 127.0.0.1:5432), user postgres / password postgres (Supabase CLI local default).
-- Override with the GUC t3.test_dblink_conn (see 90_concurrent_first_run).

create extension if not exists pgtap with schema extensions;
create extension if not exists dblink with schema extensions;

select plan(9);

create or replace function pg_temp.t3_conn()
returns text
language sql
stable
as $$
  -- Default: the server's own address as this session sees it. In the
  -- Supabase local image postgres is not a superuser and 127.0.0.1 is `trust`
  -- in pg_hba, so dblink refuses it; the docker-network address uses
  -- scram-sha-256, so the password is actually used there.
  select coalesce(
    nullif(current_setting('t3.test_dblink_conn', true), ''),
    'host=' || coalesce(host(inet_server_addr()), '127.0.0.1')
      || ' port=' || coalesce(inet_server_port()::text, '5432')
      || ' dbname=postgres user=postgres password=postgres'
  );
$$;

-- Removes exactly what this file creates (fixed test ids 71000000-…, 72000000-…,
-- 73000000-…). Runs over its own dblink connection so it commits even when
-- the calling statement aborts.
create or replace function pg_temp.t3_cleanup_91()
returns void
language plpgsql
as $$
declare
  v_name text;
begin
  foreach v_name in array coalesce(dblink_get_connections(), '{}'::text[]) loop
    if v_name like 't3_91_%' then
      perform dblink_disconnect(v_name);
    end if;
  end loop;

  perform dblink_connect('t3_91_cleanup', pg_temp.t3_conn());
  -- DELETE: local throwaway test cleanup only (see header).
  perform dblink_exec('t3_91_cleanup', $q$
    delete from public.checkouts
     where tool_id in ('73000000-0000-4000-8000-000000000001', '73000000-0000-4000-8000-000000000002');
    delete from public.tools
     where id in ('73000000-0000-4000-8000-000000000001', '73000000-0000-4000-8000-000000000002');
    delete from public.app_sessions
     where session_id in ('72000000-0000-4000-8000-000000000001', '72000000-0000-4000-8000-000000000002');
    delete from public.people
     where id in ('71000000-0000-4000-8000-000000000001', '71000000-0000-4000-8000-000000000002');
    delete from auth.users
     where id in ('71000000-0000-4000-8000-000000000001', '71000000-0000-4000-8000-000000000002');
  $q$);
  perform dblink_disconnect('t3_91_cleanup');
end;
$$;

create or replace function pg_temp.t3_run_91()
returns setof text
language plpgsql
as $fn$
declare
  c_mgr constant uuid := '71000000-0000-4000-8000-000000000001';
  c_crew constant uuid := '71000000-0000-4000-8000-000000000002';
  c_s_mgr constant uuid := '72000000-0000-4000-8000-000000000001';
  c_s_crew constant uuid := '72000000-0000-4000-8000-000000000002';
  c_t1 constant uuid := '73000000-0000-4000-8000-000000000001';  -- checkout first, then retire
  c_t2 constant uuid := '73000000-0000-4000-8000-000000000002';  -- retire first, then checkout
  v_conn text := pg_temp.t3_conn();
  v_mgr_claims text;
  v_crew_claims text;
  v_b_pid int;
  v_blocked boolean;
  v_b_rows int;
  v_b_err text;
  v_retired_id uuid;
  i int;
begin
  if exists (select 1 from public.people) then
    return next diag('people is not empty: this test needs an empty roster. Run `supabase db reset` (seed disabled) first.');
    return next skip('roster not empty', 9);
    return;
  end if;

  v_mgr_claims := json_build_object('sub', c_mgr, 'role', 'authenticated', 'session_id', c_s_mgr)::text;
  v_crew_claims := json_build_object('sub', c_crew, 'role', 'authenticated', 'session_id', c_s_crew)::text;

  begin
    perform pg_temp.t3_cleanup_91();  -- leftovers of an aborted earlier run

    -- Fixtures, committed so every connection sees them.
    perform dblink_connect('t3_91_setup', v_conn);
    perform dblink_exec('t3_91_setup', format($q$
      insert into auth.users (instance_id, id, aud, role, email, created_at, updated_at) values
        ('00000000-0000-0000-0000-000000000000', %1$L, 'authenticated', 'authenticated', 't3-91-m@people.invalid', now(), now()),
        ('00000000-0000-0000-0000-000000000000', %2$L, 'authenticated', 'authenticated', 't3-91-c@people.invalid', now(), now());
      insert into public.people (id, display_name, initials, is_manager) values
        (%1$L, 'Race Manager', 'RM', true),
        (%2$L, 'Race Crew', 'RC', false);
      insert into public.app_sessions (session_id, person_id, acting_role) values
        (%3$L, %1$L, 'manager'),
        (%4$L, %2$L, 'crew');
      insert into public.tools (id, code, name, created_by) values
        (%5$L, 'RA-1', 'Race tool one', %1$L),
        (%6$L, 'RB-1', 'Race tool two', %1$L);
    $q$, c_mgr, c_crew, c_s_mgr, c_s_crew, c_t1, c_t2));
    perform dblink_disconnect('t3_91_setup');

    -- =====================================================================
    -- Scenario 1: checkout in flight (holds FOR SHARE), retire waits, then
    -- sees the committed checkout → TOOL_CHECKED_OUT.
    -- =====================================================================
    perform dblink_connect('t3_91_a1', v_conn);
    perform dblink_exec('t3_91_a1', 'begin');
    perform dblink_exec('t3_91_a1', 'set local role authenticated');
    perform dblink_exec('t3_91_a1', format('set local request.jwt.claims = %L', v_crew_claims));
    perform dblink_exec('t3_91_a1',
      format('insert into public.checkouts (tool_id, due_on) values (%L, public.yard_today() + 1)', c_t1));

    perform dblink_connect('t3_91_b1', v_conn);
    select t.pid into v_b_pid from dblink('t3_91_b1', 'select pg_backend_pid()') as t(pid int);
    perform dblink_exec('t3_91_b1', 'begin');
    perform dblink_exec('t3_91_b1', 'set local role authenticated');
    perform dblink_exec('t3_91_b1', format('set local request.jwt.claims = %L', v_mgr_claims));
    perform dblink_send_query('t3_91_b1',
      format('select id, retired_at from public.retire_tool(%L)', c_t1));

    v_blocked := false;
    for i in 1..200 loop
      if cardinality(pg_blocking_pids(v_b_pid)) > 0 then
        v_blocked := true;
        exit;
      end if;
      perform pg_sleep(0.025);
    end loop;
    return next ok(v_blocked, 'checkout first: retire_tool waits for the in-flight checkout');

    perform dblink_exec('t3_91_a1', 'commit');

    select count(*) into v_b_rows
      from dblink_get_result('t3_91_b1', false) as t(id uuid, retired_at timestamptz);
    v_b_err := dblink_error_message('t3_91_b1');
    perform dblink_disconnect('t3_91_b1');  -- rolls back B's failed transaction
    perform dblink_disconnect('t3_91_a1');

    return next ok(v_b_rows = 0 and position('TOOL_CHECKED_OUT' in coalesce(v_b_err, '')) > 0,
                   'checkout first: retire_tool raises TOOL_CHECKED_OUT');
    if not (v_b_rows = 0 and position('TOOL_CHECKED_OUT' in coalesce(v_b_err, '')) > 0) then
      return next diag('retire error: ' || coalesce(v_b_err, '<none>') || ' rows: ' || v_b_rows);
    end if;
    return next ok((select retired_at is null from public.tools where id = c_t1),
                   'checkout first: the tool stays active');
    return next is((select count(*)::int from public.checkouts where tool_id = c_t1 and checked_in_at is null), 1,
                   'checkout first: the checkout is open');

    -- =====================================================================
    -- Scenario 2: retire in flight (holds FOR UPDATE, retired_at set), the
    -- checkout's guard waits on FOR SHARE, then re-checks retired_at is null
    -- on the committed row → TOOL_RETIRED.
    -- =====================================================================
    perform dblink_connect('t3_91_a2', v_conn);
    perform dblink_exec('t3_91_a2', 'begin');
    perform dblink_exec('t3_91_a2', 'set local role authenticated');
    perform dblink_exec('t3_91_a2', format('set local request.jwt.claims = %L', v_mgr_claims));
    select t.id into v_retired_id
      from dblink('t3_91_a2', format('select id from public.retire_tool(%L)', c_t2)) as t(id uuid);

    perform dblink_connect('t3_91_b2', v_conn);
    select t.pid into v_b_pid from dblink('t3_91_b2', 'select pg_backend_pid()') as t(pid int);
    perform dblink_exec('t3_91_b2', 'begin');
    perform dblink_exec('t3_91_b2', 'set local role authenticated');
    perform dblink_exec('t3_91_b2', format('set local request.jwt.claims = %L', v_crew_claims));
    perform dblink_send_query('t3_91_b2',
      format('insert into public.checkouts (tool_id, due_on) values (%L, public.yard_today() + 1) returning id', c_t2));

    v_blocked := false;
    for i in 1..200 loop
      if cardinality(pg_blocking_pids(v_b_pid)) > 0 then
        v_blocked := true;
        exit;
      end if;
      perform pg_sleep(0.025);
    end loop;
    return next ok(v_blocked and v_retired_id = c_t2, 'retire first: the checkout waits for the in-flight retire');

    perform dblink_exec('t3_91_a2', 'commit');

    select count(*) into v_b_rows
      from dblink_get_result('t3_91_b2', false) as t(id uuid);
    v_b_err := dblink_error_message('t3_91_b2');
    perform dblink_disconnect('t3_91_b2');
    perform dblink_disconnect('t3_91_a2');

    return next ok(v_b_rows = 0 and position('TOOL_RETIRED' in coalesce(v_b_err, '')) > 0,
                   'retire first: the checkout raises TOOL_RETIRED');
    if not (v_b_rows = 0 and position('TOOL_RETIRED' in coalesce(v_b_err, '')) > 0) then
      return next diag('checkout error: ' || coalesce(v_b_err, '<none>') || ' rows: ' || v_b_rows);
    end if;
    return next ok((select retired_at is not null from public.tools where id = c_t2),
                   'retire first: the tool is retired');
    return next is((select count(*)::int from public.checkouts where tool_id = c_t2), 0,
                   'retire first: no checkout row was written');

    -- =====================================================================
    -- Invariant
    -- =====================================================================
    return next is(
      (select count(*)::int
         from public.checkouts c
         join public.tools t on t.id = c.tool_id
        where t.retired_at is not null
          and c.checked_in_at is null),
      0,
      'no retired tool has an open checkout'
    );
  exception
    when others then
      perform pg_temp.t3_cleanup_91();
      raise;
  end;

  perform pg_temp.t3_cleanup_91();
end;
$fn$;

select * from pg_temp.t3_run_91();

select * from finish();
