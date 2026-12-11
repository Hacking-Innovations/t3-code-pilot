-- Lane B pgTAP · 90 · two concurrent create_first_manager calls (must-fix 4).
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
-- Override with the GUC t3.test_dblink_conn, e.g.
--   PGOPTIONS="-c t3.test_dblink_conn='dbname=postgres user=postgres password=... host=<db host> port=5432'"

create extension if not exists pgtap with schema extensions;
create extension if not exists dblink with schema extensions;

select plan(6);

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

-- Removes exactly what this file creates (fixed test ids 70000000-…-01/02).
-- Runs over its own dblink connection so it commits even when the calling
-- statement aborts.
create or replace function pg_temp.t3_cleanup_90()
returns void
language plpgsql
as $$
declare
  v_name text;
begin
  foreach v_name in array coalesce(dblink_get_connections(), '{}'::text[]) loop
    if v_name like 't3_90_%' then
      perform dblink_disconnect(v_name);
    end if;
  end loop;

  perform dblink_connect('t3_90_cleanup', pg_temp.t3_conn());
  -- DELETE: local throwaway test cleanup only (see header).
  perform dblink_exec('t3_90_cleanup', $q$
    delete from public.app_sessions
     where person_id in ('70000000-0000-4000-8000-000000000001', '70000000-0000-4000-8000-000000000002');
    delete from public.people
     where id in ('70000000-0000-4000-8000-000000000001', '70000000-0000-4000-8000-000000000002');
    delete from auth.users
     where id in ('70000000-0000-4000-8000-000000000001', '70000000-0000-4000-8000-000000000002');
  $q$);
  perform dblink_disconnect('t3_90_cleanup');
end;
$$;

create or replace function pg_temp.t3_run_90()
returns setof text
language plpgsql
as $fn$
declare
  c_u1 constant uuid := '70000000-0000-4000-8000-000000000001';
  c_u2 constant uuid := '70000000-0000-4000-8000-000000000002';
  v_conn text := pg_temp.t3_conn();
  v_b_pid int;
  v_blocked boolean := false;
  v_a_is_manager boolean;
  v_b_rows int;
  v_b_err text;
  i int;
begin
  if exists (select 1 from public.people) then
    return next diag('people is not empty: this test needs an empty roster. Run `supabase db reset` (seed disabled) first.');
    return next skip('roster not empty', 6);
    return;
  end if;

  begin
    perform pg_temp.t3_cleanup_90();  -- leftovers of an aborted earlier run

    -- Fixtures: two auth users, committed so both racers can see them.
    perform dblink_connect('t3_90_setup', v_conn);
    perform dblink_exec('t3_90_setup', format($q$
      insert into auth.users (instance_id, id, aud, role, email, created_at, updated_at) values
        ('00000000-0000-0000-0000-000000000000', %L, 'authenticated', 'authenticated', 't3-90-a@people.invalid', now(), now()),
        ('00000000-0000-0000-0000-000000000000', %L, 'authenticated', 'authenticated', 't3-90-b@people.invalid', now(), now())
    $q$, c_u1, c_u2));
    perform dblink_disconnect('t3_90_setup');

    -- Racer A: open a transaction, call create_first_manager (takes the roster
    -- advisory lock and inserts), do NOT commit yet.
    perform dblink_connect('t3_90_a', v_conn);
    perform dblink_exec('t3_90_a', 'begin');
    perform dblink_exec('t3_90_a', 'set local role service_role');
    select t.is_manager into v_a_is_manager
      from dblink('t3_90_a',
                  format('select is_manager from public.create_first_manager(%L, %L)', c_u1, 'Racer A'))
           as t(is_manager boolean);

    -- Racer B: same call, sent async. It must block on the advisory lock.
    perform dblink_connect('t3_90_b', v_conn);
    select t.pid into v_b_pid from dblink('t3_90_b', 'select pg_backend_pid()') as t(pid int);
    perform dblink_exec('t3_90_b', 'set role service_role');
    perform dblink_send_query('t3_90_b',
      format('select id, is_manager from public.create_first_manager(%L, %L)', c_u2, 'Racer B'));

    for i in 1..200 loop
      if cardinality(pg_blocking_pids(v_b_pid)) > 0 then
        v_blocked := true;
        exit;
      end if;
      perform pg_sleep(0.025);
    end loop;
    return next ok(v_blocked, 'second create_first_manager waits on the roster advisory lock');

    -- A commits; B wakes up, re-checks the roster with a fresh snapshot.
    perform dblink_exec('t3_90_a', 'commit');

    select count(*) into v_b_rows
      from dblink_get_result('t3_90_b', false) as t(id uuid, is_manager boolean);
    v_b_err := dblink_error_message('t3_90_b');

    return next ok(coalesce(v_a_is_manager, false), 'first caller becomes manager');
    return next is(v_b_rows, 0, 'second caller gets no row');
    return next ok(position('ROSTER_NOT_EMPTY' in coalesce(v_b_err, '')) > 0,
                   'second caller gets ROSTER_NOT_EMPTY');
    if position('ROSTER_NOT_EMPTY' in coalesce(v_b_err, '')) = 0 then
      return next diag('second caller error: ' || coalesce(v_b_err, '<none>'));
    end if;
    return next is((select count(*)::int from public.people), 1, 'exactly one person row after the race');
    return next is((select count(*)::int from public.people where is_manager), 1, 'exactly one manager after the race');
  exception
    when others then
      perform pg_temp.t3_cleanup_90();
      raise;
  end;

  perform pg_temp.t3_cleanup_90();
end;
$fn$;

select * from pg_temp.t3_run_90();

select * from finish();
