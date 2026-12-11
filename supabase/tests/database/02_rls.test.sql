-- Lane B pgTAP · 02 · every row of the §2.3 table as anon, crew, manager,
-- a manager in a crew-only session, and a manager whose JWT session_id has
-- no app_sessions row. Read paths and denied writes (positive writes are in 03).
begin;
create extension if not exists pgtap with schema extensions;

select plan(86);

-- ---------------------------------------------------------------------------
-- Fixtures (as postgres)
--   M  = Jordan P. (manager)   C = Alex R. (crew)   C2 = Sam K. (crew)
--   sessions: ...01 M acting manager, ...02 M acting crew, ...03 C crew,
--             ...04 C2 crew, ...09 has NO row
--   tools: AG-02 available, CD-07 out with C (overdue), PT-04 out with C2,
--          OM-01 retired, CS-11 available
--   checkouts: CD-07/C open (due -3), PT-04/C2 open (due +1),
--              PT-04/C closed (checked in by M)
-- ---------------------------------------------------------------------------
insert into auth.users (instance_id, id, aud, role, email, created_at, updated_at) values
  ('00000000-0000-0000-0000-000000000000', '10000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 't3-02-m@people.invalid', now(), now()),
  ('00000000-0000-0000-0000-000000000000', '10000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 't3-02-c@people.invalid', now(), now()),
  ('00000000-0000-0000-0000-000000000000', '10000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 't3-02-c2@people.invalid', now(), now());

insert into public.people (id, display_name, initials, is_manager) values
  ('10000000-0000-4000-8000-000000000001', 'Jordan P.', 'JP', true),
  ('10000000-0000-4000-8000-000000000002', 'Alex R.', 'AR', false),
  ('10000000-0000-4000-8000-000000000003', 'Sam K.', 'SK', false);

insert into public.app_sessions (session_id, person_id, acting_role) values
  ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'manager'),
  ('20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', 'crew'),
  ('20000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000002', 'crew'),
  ('20000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000003', 'crew');

insert into public.tools (id, code, name, retired_at, created_by, created_at) values
  ('30000000-0000-4000-8000-000000000001', 'AG-02', 'Angle grinder', null, '10000000-0000-4000-8000-000000000001', now() - interval '60 days'),
  ('30000000-0000-4000-8000-000000000002', 'CD-07', 'Cordless drill', null, '10000000-0000-4000-8000-000000000001', now() - interval '60 days'),
  ('30000000-0000-4000-8000-000000000003', 'PT-04', 'Pipe threader', null, '10000000-0000-4000-8000-000000000001', now() - interval '60 days'),
  ('30000000-0000-4000-8000-000000000004', 'OM-01', 'Old multimeter', now() - interval '30 days', '10000000-0000-4000-8000-000000000001', now() - interval '60 days'),
  ('30000000-0000-4000-8000-000000000005', 'CS-11', 'Circular saw', null, '10000000-0000-4000-8000-000000000001', now() - interval '60 days');

insert into public.checkouts (id, tool_id, person_id, checked_out_at, due_on, checked_in_at, checked_in_by) values
  ('40000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000002', now() - interval '5 days', public.yard_today() - 3, null, null),
  ('40000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000003', now() - interval '1 day', public.yard_today() + 1, null, null),
  ('40000000-0000-4000-8000-000000000003', '30000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000002', now() - interval '10 days', public.yard_today() - 8, now() - interval '9 days', '10000000-0000-4000-8000-000000000001');

-- ===========================================================================
-- anon (not signed in)                                              15 tests
-- ===========================================================================
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';

select throws_ok('select * from public.people', '42501', null, 'anon: people select denied');
select throws_ok('select * from public.tools', '42501', null, 'anon: tools select denied');
select throws_ok('select * from public.checkouts', '42501', null, 'anon: checkouts select denied');
select throws_ok('select * from public.app_sessions', '42501', null, 'anon: app_sessions select denied');
select throws_ok('select * from public.v_who_has_what', '42501', null, 'anon: v_who_has_what denied');
select throws_ok('select * from public.v_overdue', '42501', null, 'anon: v_overdue denied');
select throws_ok('select * from public.v_tool_history', '42501', null, 'anon: v_tool_history denied');
select throws_ok('select * from public.v_crew', '42501', null, 'anon: v_crew denied');
select throws_ok('select * from public.v_tools_admin', '42501', null, 'anon: v_tools_admin denied');
-- No-EXECUTE checks are privilege assertions, never calls: calling a function
-- the role cannot execute inside throws_ok crashed the backend (pgTAP run #1).
select ok(not has_function_privilege(current_user, 'public.crew_tools(text)', 'execute'), 'anon: crew_tools() no EXECUTE');
select ok(not has_function_privilege(current_user, 'public.is_manager()', 'execute'), 'anon: is_manager() no EXECUTE');
select throws_ok($$insert into public.tools (code, name) values ('AN-1', 'Anon tool')$$, '42501', null, 'anon: tools insert denied');
select throws_ok($$insert into public.checkouts (tool_id, due_on) values ('30000000-0000-4000-8000-000000000001', current_date + 1)$$, '42501', null, 'anon: checkouts insert denied');
select throws_ok($$insert into public.people (id, display_name, initials) values (gen_random_uuid(), 'Anon', 'A')$$, '42501', null, 'anon: people insert denied');
select is((select count(*) from public.sign_in_roster()), 3::bigint, 'anon: sign_in_roster() returns the roster');

reset role;

-- ===========================================================================
-- manager (Jordan P., manager session)                              22 tests
-- ===========================================================================
set local role authenticated;
set local request.jwt.claims = '{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated","session_id":"20000000-0000-4000-8000-000000000001"}';

select is(public.is_manager(), true, 'manager: is_manager() true');
select is(public.my_acting_role(), 'manager', 'manager: my_acting_role() = manager');
select is((select count(*) from public.people), 3::bigint, 'manager: people select returns all');
select is((select count(*) from public.tools), 5::bigint, 'manager: tools select returns all, including retired');
select is((select count(*) from public.checkouts), 3::bigint, 'manager: checkouts select returns all');
select throws_ok('select * from public.app_sessions', '42501', null, 'manager: app_sessions select denied');
select results_eq(
  'select checkout_id, tool_code, person_name, days_late from public.v_who_has_what order by due_on, tool_code',
  $$values ('40000000-0000-4000-8000-000000000001'::uuid, 'CD-07'::text, 'Alex R.'::text, 3),
           ('40000000-0000-4000-8000-000000000002'::uuid, 'PT-04'::text, 'Sam K.'::text, 0)$$,
  'manager: v_who_has_what lists open checkouts by due date with days_late'
);
select results_eq(
  'select tool_code, days_late from public.v_overdue order by due_on, tool_code',
  $$values ('CD-07'::text, 3)$$,
  'manager: v_overdue lists only past-due open checkouts'
);
select is((select count(*) from public.v_tool_history), 9::bigint, 'manager: v_tool_history has 5 added + 3 out + 1 in');
select results_eq(
  $$select event, actor_name, is_open from public.v_tool_history
    where tool_id = '30000000-0000-4000-8000-000000000003' and event <> 'added'
    order by event_at desc$$,
  $$values ('checked_out'::text, 'Sam K.'::text, true),
           ('checked_in'::text, 'Jordan P.'::text, false),
           ('checked_out'::text, 'Alex R.'::text, false)$$,
  'manager: v_tool_history for PT-04 is newest first with actors and the open flag'
);
select results_eq(
  'select display_name, role_label from public.v_crew order by display_name',
  $$values ('Alex R.'::text, 'Crew member'::text),
           ('Jordan P.'::text, 'Manager + Crew member'::text),
           ('Sam K.'::text, 'Crew member'::text)$$,
  'manager: v_crew lists everyone with role labels'
);
select results_eq(
  'select code, status, holder_name, times_out from public.v_tools_admin order by code',
  $$values ('AG-02'::text, 'available'::text, null::text, 0),
           ('CD-07'::text, 'overdue'::text, 'Alex R.'::text, 1),
           ('CS-11'::text, 'available'::text, null::text, 0),
           ('OM-01'::text, 'retired'::text, null::text, 0),
           ('PT-04'::text, 'checked_out'::text, 'Sam K.'::text, 2)$$,
  'manager: v_tools_admin lists all tools with status, holder, times out'
);
select throws_ok($$insert into public.people (id, display_name, initials) values (gen_random_uuid(), 'Nope', 'N')$$, '42501', null, 'manager: people insert denied');
select throws_ok($$update public.people set display_name = 'X' where id = '10000000-0000-4000-8000-000000000002'$$, '42501', null, 'manager: people update denied');
select throws_ok($$delete from public.people where id = '10000000-0000-4000-8000-000000000002'$$, '42501', null, 'manager: people delete denied');
select throws_ok($$update public.tools set retired_at = now() where id = '30000000-0000-4000-8000-000000000001'$$, '42501', null, 'manager: tools update denied (retire only via retire_tool)');
select throws_ok($$delete from public.tools where id = '30000000-0000-4000-8000-000000000001'$$, '42501', null, 'manager: tools delete denied');
select throws_ok($$update public.checkouts set checked_in_at = now() where id = '40000000-0000-4000-8000-000000000001'$$, '42501', null, 'manager: checkouts update denied');
select throws_ok($$delete from public.checkouts where id = '40000000-0000-4000-8000-000000000001'$$, '42501', null, 'manager: checkouts delete denied');
select throws_ok($$insert into public.app_sessions (session_id, person_id, acting_role) values (gen_random_uuid(), '10000000-0000-4000-8000-000000000001', 'manager')$$, '42501', null, 'manager: app_sessions insert denied');
select ok(not has_function_privilege(current_user, 'public.create_first_manager(uuid, text)', 'execute'), 'manager: create_first_manager() no EXECUTE');
select ok(not has_function_privilege(current_user, 'public.add_crew_person(uuid, text, uuid)', 'execute'), 'manager: add_crew_person() no EXECUTE');

reset role;

-- ===========================================================================
-- manager in a crew-only session (app_sessions says 'crew')         15 tests
-- ===========================================================================
set local role authenticated;
set local request.jwt.claims = '{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated","session_id":"20000000-0000-4000-8000-000000000002"}';

select is(public.is_manager(), false, 'manager-as-crew: is_manager() false');
select is(public.my_acting_role(), 'crew', 'manager-as-crew: my_acting_role() = crew');
select is((select array_agg(id) from public.people), array['10000000-0000-4000-8000-000000000001'::uuid], 'manager-as-crew: people select returns own row only');
select is((select count(*) from public.tools), 4::bigint, 'manager-as-crew: tools select hides retired');
select is((select count(*) from public.checkouts), 0::bigint, 'manager-as-crew: checkouts select returns own rows only (none)');
select throws_ok('select * from public.app_sessions', '42501', null, 'manager-as-crew: app_sessions select denied');
select is((select count(*) from public.v_who_has_what), 0::bigint, 'manager-as-crew: v_who_has_what returns 0 rows');
select is((select count(*) from public.v_overdue), 0::bigint, 'manager-as-crew: v_overdue returns 0 rows');
select is((select count(*) from public.v_tool_history), 0::bigint, 'manager-as-crew: v_tool_history returns 0 rows');
select is((select count(*) from public.v_crew), 0::bigint, 'manager-as-crew: v_crew returns 0 rows');
select is((select count(*) from public.v_tools_admin), 0::bigint, 'manager-as-crew: v_tools_admin returns 0 rows');
select throws_ok($$insert into public.tools (code, name) values ('MC-1', 'Crew session tool')$$, '42501', null, 'manager-as-crew: tools insert denied by RLS');
select throws_ok($$select * from public.retire_tool('30000000-0000-4000-8000-000000000001')$$, 'P0001', 'FORBIDDEN', 'manager-as-crew: retire_tool() raises FORBIDDEN');
select throws_ok($$select * from public.check_in_tool('30000000-0000-4000-8000-000000000002')$$, 'P0001', 'NOT_YOURS', 'manager-as-crew: check_in_tool() of a crew tool raises NOT_YOURS');
select is((select count(*) from public.crew_tools('')), 4::bigint, 'manager-as-crew: crew_tools() still works (crew pick list)');

reset role;

-- ===========================================================================
-- manager whose JWT session_id has no app_sessions row; missing and
-- malformed session_id claims                                       13 tests
-- ===========================================================================
set local role authenticated;
set local request.jwt.claims = '{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated","session_id":"20000000-0000-4000-8000-000000000009"}';

select is(public.is_manager(), false, 'manager-no-session-row: is_manager() false');
select is(public.my_acting_role(), 'crew', 'manager-no-session-row: my_acting_role() = crew');
select is((select count(*) from public.people), 1::bigint, 'manager-no-session-row: people select returns own row only');
select is((select count(*) from public.tools), 4::bigint, 'manager-no-session-row: tools select hides retired');
select is((select count(*) from public.v_who_has_what), 0::bigint, 'manager-no-session-row: v_who_has_what returns 0 rows');
select is((select count(*) from public.v_overdue), 0::bigint, 'manager-no-session-row: v_overdue returns 0 rows');
select is((select count(*) from public.v_tool_history), 0::bigint, 'manager-no-session-row: v_tool_history returns 0 rows');
select is((select count(*) from public.v_crew), 0::bigint, 'manager-no-session-row: v_crew returns 0 rows');
select is((select count(*) from public.v_tools_admin), 0::bigint, 'manager-no-session-row: v_tools_admin returns 0 rows');
select throws_ok($$insert into public.tools (code, name) values ('NS-1', 'No session tool')$$, '42501', null, 'manager-no-session-row: tools insert denied by RLS');
select throws_ok($$select * from public.retire_tool('30000000-0000-4000-8000-000000000001')$$, 'P0001', 'FORBIDDEN', 'manager-no-session-row: retire_tool() raises FORBIDDEN');

set local request.jwt.claims = '{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated"}';
select is(public.is_manager(), false, 'manager-without-session_id-claim: is_manager() false');

set local request.jwt.claims = '{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated","session_id":"not-a-uuid"}';
select is(public.is_manager(), false, 'manager-with-malformed-session_id: is_manager() false, no error');

reset role;

-- ===========================================================================
-- crew (Alex R.)                                                    19 tests
-- ===========================================================================
set local role authenticated;
set local request.jwt.claims = '{"sub":"10000000-0000-4000-8000-000000000002","role":"authenticated","session_id":"20000000-0000-4000-8000-000000000003"}';

select is(public.is_manager(), false, 'crew: is_manager() false');
select is(public.my_acting_role(), 'crew', 'crew: my_acting_role() = crew');
select is((select array_agg(id) from public.people), array['10000000-0000-4000-8000-000000000002'::uuid], 'crew: people select returns own row only');
select is(
  (select array_agg(code order by code) from public.tools),
  array['AG-02', 'CD-07', 'CS-11', 'PT-04']::text[],
  'crew: tools select returns active tools only (no retired)'
);
select is(
  (select array_agg(id order by id) from public.checkouts),
  array['40000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000003']::uuid[],
  'crew: checkouts select returns own rows only'
);
select throws_ok('select * from public.app_sessions', '42501', null, 'crew: app_sessions select denied');
select is((select count(*) from public.v_who_has_what), 0::bigint, 'crew: v_who_has_what returns 0 rows');
select is((select count(*) from public.v_overdue), 0::bigint, 'crew: v_overdue returns 0 rows');
select is((select count(*) from public.v_tool_history), 0::bigint, 'crew: v_tool_history returns 0 rows');
select is((select count(*) from public.v_crew), 0::bigint, 'crew: v_crew returns 0 rows');
select is((select count(*) from public.v_tools_admin), 0::bigint, 'crew: v_tools_admin returns 0 rows');
select throws_ok($$insert into public.tools (code, name) values ('CR-1', 'Crew tool')$$, '42501', null, 'crew: tools insert denied by RLS');
select throws_ok($$update public.tools set name = 'X' where id = '30000000-0000-4000-8000-000000000001'$$, '42501', null, 'crew: tools update denied');
select throws_ok($$update public.checkouts set checked_in_at = now() where id = '40000000-0000-4000-8000-000000000001'$$, '42501', null, 'crew: checkouts update denied (check-in only via check_in_tool)');
select throws_ok($$delete from public.checkouts where id = '40000000-0000-4000-8000-000000000001'$$, '42501', null, 'crew: checkouts delete denied');
select throws_ok($$select * from public.retire_tool('30000000-0000-4000-8000-000000000001')$$, 'P0001', 'FORBIDDEN', 'crew: retire_tool() raises FORBIDDEN');
select results_eq(
  $$select code, status from public.crew_tools('')$$,
  $$values ('AG-02'::text, 'available'::text),
           ('CD-07'::text, 'with_you'::text),
           ('CS-11'::text, 'available'::text),
           ('PT-04'::text, 'checked_out'::text)$$,
  'crew: crew_tools() excludes retired and reports available / with_you / checked_out'
);
select throws_ok($$select * from public.check_in_tool('30000000-0000-4000-8000-000000000003')$$, 'P0001', 'NOT_YOURS', 'crew: check_in_tool() of someone else''s tool raises NOT_YOURS');
select is((select count(*) from public.sign_in_roster()), 3::bigint, 'crew: sign_in_roster() works');

reset role;

-- crew_tools never exposes a holder column (story 6).
select is(
  pg_get_function_result('public.crew_tools(text)'::regprocedure),
  'TABLE(id uuid, code text, name text, status text)',
  'crew_tools() returns only id, code, name, status (no holder)'
);
-- Calls in these files pass q explicitly; the default (used by PostgREST when
-- q is omitted) is checked from the catalog instead.
select is(
  pg_get_function_arguments('public.crew_tools(text)'::regprocedure),
  $$q text DEFAULT ''::text$$,
  'crew_tools(q) defaults q to empty string'
);

select * from finish();
rollback;
