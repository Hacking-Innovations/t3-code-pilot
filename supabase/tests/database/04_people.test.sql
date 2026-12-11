-- Lane B pgTAP · 04 · create_first_manager, add_crew_person, sign_in_roster,
-- app_sessions manager guard. Needs an empty roster (fresh `supabase db reset`,
-- seed disabled); the first assertion says so if it is not.
begin;
create extension if not exists pgtap with schema extensions;

select plan(24);

select is((select count(*) from public.people), 0::bigint, 'precondition: roster is empty (run on a fresh `supabase db reset`)');

-- auth users (the server action creates these before calling the RPCs)
insert into auth.users (instance_id, id, aud, role, email, created_at, updated_at) values
  ('00000000-0000-0000-0000-000000000000', '50000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 't3-04-u1@people.invalid', now(), now()),
  ('00000000-0000-0000-0000-000000000000', '50000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 't3-04-u2@people.invalid', now(), now()),
  ('00000000-0000-0000-0000-000000000000', '50000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 't3-04-u3@people.invalid', now(), now()),
  ('00000000-0000-0000-0000-000000000000', '50000000-0000-4000-8000-000000000004', 'authenticated', 'authenticated', 't3-04-u4@people.invalid', now(), now());

-- The server calls these RPCs with the service-role client.
set local role service_role;

-- ---------------------------------------------------------------------------
-- create_first_manager
-- ---------------------------------------------------------------------------
select throws_ok($$select * from public.create_first_manager('50000000-0000-4000-8000-000000000001', '   ')$$, 'P0001', 'INVALID_NAME', 'create_first_manager: blank name raises INVALID_NAME');
select throws_ok($$select * from public.create_first_manager('50000000-0000-4000-8000-000000000001', null)$$, 'P0001', 'INVALID_NAME', 'create_first_manager: null name raises INVALID_NAME');
select throws_ok($$select * from public.create_first_manager('50000000-0000-4000-8000-000000000001', repeat('x', 41))$$, 'P0001', 'INVALID_NAME', 'create_first_manager: 41-char name raises INVALID_NAME');

select results_eq(
  $$select display_name, initials, is_manager from public.create_first_manager('50000000-0000-4000-8000-000000000001', '  Jordan    P. ')$$,
  $$values ('Jordan P.'::text, 'JP'::text, true)$$,
  'create_first_manager: empty roster → manager, name trimmed/collapsed, initials derived'
);
select is((select count(*) from public.people where is_manager), 1::bigint, 'create_first_manager: exactly one manager row');

select throws_ok($$select * from public.create_first_manager('50000000-0000-4000-8000-000000000002', 'Alex R.')$$, 'P0001', 'ROSTER_NOT_EMPTY', 'create_first_manager: non-empty roster raises ROSTER_NOT_EMPTY');
select is((select count(*) from public.people), 1::bigint, 'create_first_manager: nothing inserted after ROSTER_NOT_EMPTY');

-- ---------------------------------------------------------------------------
-- add_crew_person
-- ---------------------------------------------------------------------------
select results_eq(
  $$select display_name, initials, is_manager from public.add_crew_person('50000000-0000-4000-8000-000000000002', 'Alex R.', '50000000-0000-4000-8000-000000000001')$$,
  $$values ('Alex R.'::text, 'AR'::text, false)$$,
  'add_crew_person: manager adds crew; is_manager false; initials AR'
);
select throws_ok($$select * from public.add_crew_person('50000000-0000-4000-8000-000000000003', 'alex r.', '50000000-0000-4000-8000-000000000001')$$, 'P0001', 'NAME_TAKEN', 'add_crew_person: duplicate name (case-insensitive) raises NAME_TAKEN');
select throws_ok($$select * from public.add_crew_person('50000000-0000-4000-8000-000000000003', '  ALEX   R. ', '50000000-0000-4000-8000-000000000001')$$, 'P0001', 'NAME_TAKEN', 'add_crew_person: duplicate after trim/collapse raises NAME_TAKEN');
select throws_ok($$select * from public.add_crew_person('50000000-0000-4000-8000-000000000003', 'Sam K.', '50000000-0000-4000-8000-000000000002')$$, 'P0001', 'FORBIDDEN', 'add_crew_person: added_by a non-manager raises FORBIDDEN');
select throws_ok($$select * from public.add_crew_person('50000000-0000-4000-8000-000000000003', 'Sam K.', '50000000-0000-4000-8000-0000000000ff')$$, 'P0001', 'FORBIDDEN', 'add_crew_person: added_by an unknown id raises FORBIDDEN');
select throws_ok($$select * from public.add_crew_person('50000000-0000-4000-8000-000000000003', 'Sam K.', null)$$, 'P0001', 'FORBIDDEN', 'add_crew_person: null added_by raises FORBIDDEN');
select throws_ok($$select * from public.add_crew_person('50000000-0000-4000-8000-000000000003', '', '50000000-0000-4000-8000-000000000001')$$, 'P0001', 'INVALID_NAME', 'add_crew_person: blank name raises INVALID_NAME');
select results_eq(
  $$select initials, is_manager from public.add_crew_person('50000000-0000-4000-8000-000000000003', 'sam', '50000000-0000-4000-8000-000000000001')$$,
  $$values ('S'::text, false)$$,
  'add_crew_person: single-word name → one initial, uppercased'
);

-- ---------------------------------------------------------------------------
-- sign_in_roster as anon
-- ---------------------------------------------------------------------------
reset role;
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select results_eq(
  'select display_name, initials, is_manager from public.sign_in_roster()',
  $$values ('Alex R.'::text, 'AR'::text, false), ('Jordan P.'::text, 'JP'::text, true), ('sam'::text, 'S'::text, false)$$,
  'sign_in_roster: anon gets names, initials and manager flag, ordered by name'
);
reset role;

-- ---------------------------------------------------------------------------
-- app_sessions manager guard (service_role writes rows in signIn)
-- ---------------------------------------------------------------------------
set local role service_role;
select throws_ok(
  $$insert into public.app_sessions (session_id, person_id, acting_role) values ('60000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000002', 'manager')$$,
  'P0001', 'NOT_A_MANAGER', 'app_sessions: manager role for a non-manager raises NOT_A_MANAGER'
);
select lives_ok(
  $$insert into public.app_sessions (session_id, person_id, acting_role) values ('60000000-0000-4000-8000-000000000002', '50000000-0000-4000-8000-000000000002', 'crew')$$,
  'app_sessions: crew role for crew is allowed'
);
select lives_ok(
  $$insert into public.app_sessions (session_id, person_id, acting_role) values ('60000000-0000-4000-8000-000000000003', '50000000-0000-4000-8000-000000000001', 'manager')$$,
  'app_sessions: manager role for a manager is allowed'
);
select throws_ok(
  $$update public.app_sessions set acting_role = 'manager' where session_id = '60000000-0000-4000-8000-000000000002'$$,
  'P0001', 'NOT_A_MANAGER', 'app_sessions: upgrading a crew member''s session to manager raises NOT_A_MANAGER'
);
select throws_ok(
  $$insert into public.app_sessions (session_id, person_id, acting_role) values ('60000000-0000-4000-8000-000000000004', '50000000-0000-4000-8000-000000000001', 'admin')$$,
  '23514', null, 'app_sessions: acting_role outside (crew, manager) violates the check'
);
reset role;

-- ---------------------------------------------------------------------------
-- authenticated cannot reach the people RPCs or app_sessions
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"50000000-0000-4000-8000-000000000001","role":"authenticated","session_id":"60000000-0000-4000-8000-000000000003"}';
-- Privilege assertion, not a call (calling without EXECUTE crashed the backend in run #1).
select ok(not has_function_privilege(current_user, 'public.add_crew_person(uuid, text, uuid)', 'execute'), 'authenticated manager: add_crew_person() no EXECUTE (server action only)');
select throws_ok($$insert into public.app_sessions (session_id, person_id, acting_role) values ('60000000-0000-4000-8000-000000000005', '50000000-0000-4000-8000-000000000001', 'manager')$$, '42501', null, 'authenticated manager: app_sessions insert denied');
reset role;

select * from finish();
rollback;
