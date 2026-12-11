-- Lane B pgTAP · 01 · every cell of the §2.2 function grant table, table and
-- column privileges (§2.1 column lockdown, §2.3), view grants, RLS switched on.
begin;
create extension if not exists pgtap with schema extensions;

select plan(84);

-- ---------------------------------------------------------------------------
-- §2.2 function grants: anon / authenticated / service_role
-- ---------------------------------------------------------------------------

-- sign_in_roster(): yes / yes / yes
select function_privs_are('public', 'sign_in_roster', '{}'::name[], 'anon', array['EXECUTE']::name[], 'sign_in_roster(): anon can execute');
select function_privs_are('public', 'sign_in_roster', '{}'::name[], 'authenticated', array['EXECUTE']::name[], 'sign_in_roster(): authenticated can execute');
select function_privs_are('public', 'sign_in_roster', '{}'::name[], 'service_role', array['EXECUTE']::name[], 'sign_in_roster(): service_role can execute');

-- is_manager(): no / yes / yes
select function_privs_are('public', 'is_manager', '{}'::name[], 'anon', '{}'::name[], 'is_manager(): anon cannot execute');
select function_privs_are('public', 'is_manager', '{}'::name[], 'authenticated', array['EXECUTE']::name[], 'is_manager(): authenticated can execute');
select function_privs_are('public', 'is_manager', '{}'::name[], 'service_role', array['EXECUTE']::name[], 'is_manager(): service_role can execute');

-- my_acting_role(): no / yes / yes
select function_privs_are('public', 'my_acting_role', '{}'::name[], 'anon', '{}'::name[], 'my_acting_role(): anon cannot execute');
select function_privs_are('public', 'my_acting_role', '{}'::name[], 'authenticated', array['EXECUTE']::name[], 'my_acting_role(): authenticated can execute');
select function_privs_are('public', 'my_acting_role', '{}'::name[], 'service_role', array['EXECUTE']::name[], 'my_acting_role(): service_role can execute');

-- yard_today(): no / yes / yes
select function_privs_are('public', 'yard_today', '{}'::name[], 'anon', '{}'::name[], 'yard_today(): anon cannot execute');
select function_privs_are('public', 'yard_today', '{}'::name[], 'authenticated', array['EXECUTE']::name[], 'yard_today(): authenticated can execute');
select function_privs_are('public', 'yard_today', '{}'::name[], 'service_role', array['EXECUTE']::name[], 'yard_today(): service_role can execute');

-- crew_tools(text): no / yes / yes
select function_privs_are('public', 'crew_tools', array['text']::name[], 'anon', '{}'::name[], 'crew_tools(text): anon cannot execute');
select function_privs_are('public', 'crew_tools', array['text']::name[], 'authenticated', array['EXECUTE']::name[], 'crew_tools(text): authenticated can execute');
select function_privs_are('public', 'crew_tools', array['text']::name[], 'service_role', array['EXECUTE']::name[], 'crew_tools(text): service_role can execute');

-- check_in_tool(uuid): no / yes / yes
select function_privs_are('public', 'check_in_tool', array['uuid']::name[], 'anon', '{}'::name[], 'check_in_tool(uuid): anon cannot execute');
select function_privs_are('public', 'check_in_tool', array['uuid']::name[], 'authenticated', array['EXECUTE']::name[], 'check_in_tool(uuid): authenticated can execute');
select function_privs_are('public', 'check_in_tool', array['uuid']::name[], 'service_role', array['EXECUTE']::name[], 'check_in_tool(uuid): service_role can execute');

-- retire_tool(uuid): no / yes / yes
select function_privs_are('public', 'retire_tool', array['uuid']::name[], 'anon', '{}'::name[], 'retire_tool(uuid): anon cannot execute');
select function_privs_are('public', 'retire_tool', array['uuid']::name[], 'authenticated', array['EXECUTE']::name[], 'retire_tool(uuid): authenticated can execute');
select function_privs_are('public', 'retire_tool', array['uuid']::name[], 'service_role', array['EXECUTE']::name[], 'retire_tool(uuid): service_role can execute');

-- create_first_manager(uuid, text): no / no / yes
select function_privs_are('public', 'create_first_manager', array['uuid', 'text']::name[], 'anon', '{}'::name[], 'create_first_manager(uuid, text): anon cannot execute');
select function_privs_are('public', 'create_first_manager', array['uuid', 'text']::name[], 'authenticated', '{}'::name[], 'create_first_manager(uuid, text): authenticated cannot execute');
select function_privs_are('public', 'create_first_manager', array['uuid', 'text']::name[], 'service_role', array['EXECUTE']::name[], 'create_first_manager(uuid, text): service_role can execute');

-- add_crew_person(uuid, text, uuid): no / no / yes
select function_privs_are('public', 'add_crew_person', array['uuid', 'text', 'uuid']::name[], 'anon', '{}'::name[], 'add_crew_person(uuid, text, uuid): anon cannot execute');
select function_privs_are('public', 'add_crew_person', array['uuid', 'text', 'uuid']::name[], 'authenticated', '{}'::name[], 'add_crew_person(uuid, text, uuid): authenticated cannot execute');
select function_privs_are('public', 'add_crew_person', array['uuid', 'text', 'uuid']::name[], 'service_role', array['EXECUTE']::name[], 'add_crew_person(uuid, text, uuid): service_role can execute');

-- trigger functions: no / no / no (owner only)
select function_privs_are('public', 'checkouts_force_insert', '{}'::name[], 'anon', '{}'::name[], 'checkouts_force_insert(): anon cannot execute');
select function_privs_are('public', 'checkouts_force_insert', '{}'::name[], 'authenticated', '{}'::name[], 'checkouts_force_insert(): authenticated cannot execute');
select function_privs_are('public', 'checkouts_force_insert', '{}'::name[], 'service_role', '{}'::name[], 'checkouts_force_insert(): service_role cannot execute');
select function_privs_are('public', 'checkouts_retired_guard', '{}'::name[], 'anon', '{}'::name[], 'checkouts_retired_guard(): anon cannot execute');
select function_privs_are('public', 'checkouts_retired_guard', '{}'::name[], 'authenticated', '{}'::name[], 'checkouts_retired_guard(): authenticated cannot execute');
select function_privs_are('public', 'checkouts_retired_guard', '{}'::name[], 'service_role', '{}'::name[], 'checkouts_retired_guard(): service_role cannot execute');
select function_privs_are('public', 'tools_force_insert', '{}'::name[], 'anon', '{}'::name[], 'tools_force_insert(): anon cannot execute');
select function_privs_are('public', 'tools_force_insert', '{}'::name[], 'authenticated', '{}'::name[], 'tools_force_insert(): authenticated cannot execute');
select function_privs_are('public', 'tools_force_insert', '{}'::name[], 'service_role', '{}'::name[], 'tools_force_insert(): service_role cannot execute');
select function_privs_are('public', 'app_sessions_manager_guard', '{}'::name[], 'anon', '{}'::name[], 'app_sessions_manager_guard(): anon cannot execute');
select function_privs_are('public', 'app_sessions_manager_guard', '{}'::name[], 'authenticated', '{}'::name[], 'app_sessions_manager_guard(): authenticated cannot execute');
select function_privs_are('public', 'app_sessions_manager_guard', '{}'::name[], 'service_role', '{}'::name[], 'app_sessions_manager_guard(): service_role cannot execute');

-- ---------------------------------------------------------------------------
-- Function hygiene: all 13 exist, none executable by PUBLIC, all search_path=''
-- ---------------------------------------------------------------------------
select is(
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public'
     and p.proname in ('sign_in_roster', 'is_manager', 'my_acting_role', 'yard_today', 'crew_tools',
                       'check_in_tool', 'retire_tool', 'create_first_manager', 'add_crew_person',
                       'checkouts_force_insert', 'checkouts_retired_guard', 'tools_force_insert',
                       'app_sessions_manager_guard')),
  13::bigint,
  'all 13 Lane B functions exist exactly once (no stray overloads)'
);

select is(
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public'
     and p.proname in ('sign_in_roster', 'is_manager', 'my_acting_role', 'yard_today', 'crew_tools',
                       'check_in_tool', 'retire_tool', 'create_first_manager', 'add_crew_person',
                       'checkouts_force_insert', 'checkouts_retired_guard', 'tools_force_insert',
                       'app_sessions_manager_guard')
     and has_function_privilege('public', p.oid, 'EXECUTE')),
  0::bigint,
  'no Lane B function is executable by PUBLIC'
);

select is(
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public'
     and p.proname in ('sign_in_roster', 'is_manager', 'my_acting_role', 'yard_today', 'crew_tools',
                       'check_in_tool', 'retire_tool', 'create_first_manager', 'add_crew_person',
                       'checkouts_force_insert', 'checkouts_retired_guard', 'tools_force_insert',
                       'app_sessions_manager_guard')
     and not exists (
       select 1 from unnest(coalesce(p.proconfig, '{}'::text[])) cfg
       where cfg in ('search_path=""', 'search_path=')
     )),
  0::bigint,
  'every Lane B function sets search_path = '''''
);

-- ---------------------------------------------------------------------------
-- Table privileges: anon has none on any table
-- ---------------------------------------------------------------------------
select table_privs_are('public', 'people', 'anon', '{}'::name[], 'anon: no privileges on people');
select table_privs_are('public', 'app_sessions', 'anon', '{}'::name[], 'anon: no privileges on app_sessions');
select table_privs_are('public', 'tools', 'anon', '{}'::name[], 'anon: no privileges on tools');
select table_privs_are('public', 'checkouts', 'anon', '{}'::name[], 'anon: no privileges on checkouts');

-- authenticated: table-level SELECT only where policies allow; app_sessions none
select table_privs_are('public', 'people', 'authenticated', array['SELECT']::name[], 'authenticated: people SELECT only');
select table_privs_are('public', 'app_sessions', 'authenticated', '{}'::name[], 'authenticated: no privileges on app_sessions');
select table_privs_are('public', 'tools', 'authenticated', array['SELECT']::name[], 'authenticated: tools table-level SELECT only');
select table_privs_are('public', 'checkouts', 'authenticated', array['SELECT']::name[], 'authenticated: checkouts table-level SELECT only');

-- Column lockdown: tools insert (code, name) only
select column_privs_are('public', 'tools', 'code', 'authenticated', array['INSERT', 'SELECT']::name[], 'authenticated: tools.code insert + select');
select column_privs_are('public', 'tools', 'name', 'authenticated', array['INSERT', 'SELECT']::name[], 'authenticated: tools.name insert + select');
select column_privs_are('public', 'tools', 'id', 'authenticated', array['SELECT']::name[], 'authenticated: tools.id select only');
select column_privs_are('public', 'tools', 'retired_at', 'authenticated', array['SELECT']::name[], 'authenticated: tools.retired_at select only');
select column_privs_are('public', 'tools', 'created_by', 'authenticated', array['SELECT']::name[], 'authenticated: tools.created_by select only');
select column_privs_are('public', 'tools', 'created_at', 'authenticated', array['SELECT']::name[], 'authenticated: tools.created_at select only');
select column_privs_are('public', 'tools', 'is_demo', 'authenticated', array['SELECT']::name[], 'authenticated: tools.is_demo select only');

-- Column lockdown: checkouts insert (tool_id, due_on) only
select column_privs_are('public', 'checkouts', 'tool_id', 'authenticated', array['INSERT', 'SELECT']::name[], 'authenticated: checkouts.tool_id insert + select');
select column_privs_are('public', 'checkouts', 'due_on', 'authenticated', array['INSERT', 'SELECT']::name[], 'authenticated: checkouts.due_on insert + select');
select column_privs_are('public', 'checkouts', 'id', 'authenticated', array['SELECT']::name[], 'authenticated: checkouts.id select only');
select column_privs_are('public', 'checkouts', 'person_id', 'authenticated', array['SELECT']::name[], 'authenticated: checkouts.person_id select only');
select column_privs_are('public', 'checkouts', 'checked_out_at', 'authenticated', array['SELECT']::name[], 'authenticated: checkouts.checked_out_at select only');
select column_privs_are('public', 'checkouts', 'checked_in_at', 'authenticated', array['SELECT']::name[], 'authenticated: checkouts.checked_in_at select only');
select column_privs_are('public', 'checkouts', 'checked_in_by', 'authenticated', array['SELECT']::name[], 'authenticated: checkouts.checked_in_by select only');
select column_privs_are('public', 'checkouts', 'is_demo', 'authenticated', array['SELECT']::name[], 'authenticated: checkouts.is_demo select only');

select ok(
  not has_any_column_privilege('authenticated', 'public.people', 'INSERT'),
  'authenticated: no INSERT on any people column'
);

select ok(
  not has_any_column_privilege('authenticated', 'public.app_sessions', 'SELECT')
  and not has_any_column_privilege('authenticated', 'public.app_sessions', 'INSERT')
  and not has_any_column_privilege('authenticated', 'public.app_sessions', 'UPDATE'),
  'authenticated: no column privileges on app_sessions'
);

select ok(
  not has_any_column_privilege('authenticated', 'public.people', 'UPDATE')
  and not has_any_column_privilege('authenticated', 'public.tools', 'UPDATE')
  and not has_any_column_privilege('authenticated', 'public.checkouts', 'UPDATE')
  and not has_table_privilege('authenticated', 'public.people', 'DELETE, TRUNCATE')
  and not has_table_privilege('authenticated', 'public.tools', 'DELETE, TRUNCATE')
  and not has_table_privilege('authenticated', 'public.checkouts', 'DELETE, TRUNCATE'),
  'authenticated: no UPDATE / DELETE / TRUNCATE anywhere'
);

select ok(
  not has_any_column_privilege('anon', 'public.people', 'SELECT, INSERT, UPDATE, REFERENCES')
  and not has_any_column_privilege('anon', 'public.app_sessions', 'SELECT, INSERT, UPDATE, REFERENCES')
  and not has_any_column_privilege('anon', 'public.tools', 'SELECT, INSERT, UPDATE, REFERENCES')
  and not has_any_column_privilege('anon', 'public.checkouts', 'SELECT, INSERT, UPDATE, REFERENCES'),
  'anon: no column privileges on any table'
);

select ok(
  has_table_privilege('service_role', 'public.app_sessions', 'SELECT')
  and has_table_privilege('service_role', 'public.app_sessions', 'INSERT')
  and has_table_privilege('service_role', 'public.people', 'SELECT')
  and has_table_privilege('service_role', 'public.people', 'INSERT'),
  'service_role: keeps SELECT/INSERT on app_sessions and people (signIn, seed)'
);

-- ---------------------------------------------------------------------------
-- Views: authenticated SELECT only, anon nothing, security_invoker on
-- ---------------------------------------------------------------------------
select ok(not has_table_privilege('anon', 'public.v_who_has_what', 'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER'), 'anon: no privileges on v_who_has_what');
select ok(not has_table_privilege('anon', 'public.v_overdue', 'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER'), 'anon: no privileges on v_overdue');
select ok(not has_table_privilege('anon', 'public.v_tool_history', 'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER'), 'anon: no privileges on v_tool_history');
select ok(not has_table_privilege('anon', 'public.v_crew', 'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER'), 'anon: no privileges on v_crew');
select ok(not has_table_privilege('anon', 'public.v_tools_admin', 'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER'), 'anon: no privileges on v_tools_admin');

select ok(has_table_privilege('authenticated', 'public.v_who_has_what', 'SELECT') and not has_table_privilege('authenticated', 'public.v_who_has_what', 'INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER'), 'authenticated: v_who_has_what SELECT only');
select ok(has_table_privilege('authenticated', 'public.v_overdue', 'SELECT') and not has_table_privilege('authenticated', 'public.v_overdue', 'INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER'), 'authenticated: v_overdue SELECT only');
select ok(has_table_privilege('authenticated', 'public.v_tool_history', 'SELECT') and not has_table_privilege('authenticated', 'public.v_tool_history', 'INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER'), 'authenticated: v_tool_history SELECT only');
select ok(has_table_privilege('authenticated', 'public.v_crew', 'SELECT') and not has_table_privilege('authenticated', 'public.v_crew', 'INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER'), 'authenticated: v_crew SELECT only');
select ok(has_table_privilege('authenticated', 'public.v_tools_admin', 'SELECT') and not has_table_privilege('authenticated', 'public.v_tools_admin', 'INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER'), 'authenticated: v_tools_admin SELECT only');

select is(
  (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public'
     and c.relkind = 'v'
     and c.relname in ('v_who_has_what', 'v_overdue', 'v_tool_history', 'v_crew', 'v_tools_admin')
     and array_to_string(c.reloptions, ',') ~* 'security_invoker=(true|on|1)'),
  5::bigint,
  'all five manager views are security_invoker'
);

-- ---------------------------------------------------------------------------
-- RLS on, race-guard index, default privileges for new tables
-- ---------------------------------------------------------------------------
select is(
  (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public'
     and c.relname in ('people', 'app_sessions', 'tools', 'checkouts')
     and c.relrowsecurity),
  4::bigint,
  'RLS is enabled on people, app_sessions, tools, checkouts'
);

select ok(
  exists (
    select 1 from pg_indexes
    where schemaname = 'public'
      and tablename = 'checkouts'
      and indexname = 'checkouts_one_open_per_tool'
      and indexdef ilike 'create unique index%(tool_id)%where (checked_in_at is null)%'
  ),
  'race guard checkouts_one_open_per_tool is a unique partial index on (tool_id) where checked_in_at is null'
);

-- A new table created by the migration owner in public gets nothing for anon.
create table public.t3_probe_default_privs (id int);
select ok(
  not has_table_privilege('anon', 'public.t3_probe_default_privs', 'SELECT, INSERT, UPDATE, DELETE'),
  'default privileges: new public tables grant nothing to anon'
);

select * from finish();
rollback;
