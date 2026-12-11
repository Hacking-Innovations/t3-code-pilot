-- Lane B pgTAP · 03 · column lockdown + forcing triggers (must-fix 2), BAD_DATE,
-- TOOL_RETIRED, the one-open-checkout race guard (23505), check_in_tool,
-- retire_tool, crew_tools search, manager tools insert, demo-seed path.
begin;
create extension if not exists pgtap with schema extensions;

select plan(47);

-- ---------------------------------------------------------------------------
-- Fixtures (as postgres) — same shape as 02_rls.test.sql
--   M  = Jordan P. (manager)   C = Alex R. (crew)   C2 = Sam K. (crew)
--   tools: AG-02 available, CD-07 out with C (overdue), PT-04 out with C2,
--          OM-01 retired, CS-11 available
-- ---------------------------------------------------------------------------
insert into auth.users (instance_id, id, aud, role, email, created_at, updated_at) values
  ('00000000-0000-0000-0000-000000000000', '10000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 't3-03-m@people.invalid', now(), now()),
  ('00000000-0000-0000-0000-000000000000', '10000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 't3-03-c@people.invalid', now(), now()),
  ('00000000-0000-0000-0000-000000000000', '10000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 't3-03-c2@people.invalid', now(), now());

insert into public.people (id, display_name, initials, is_manager) values
  ('10000000-0000-4000-8000-000000000001', 'Jordan P.', 'JP', true),
  ('10000000-0000-4000-8000-000000000002', 'Alex R.', 'AR', false),
  ('10000000-0000-4000-8000-000000000003', 'Sam K.', 'SK', false);

insert into public.app_sessions (session_id, person_id, acting_role) values
  ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'manager'),
  ('20000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000002', 'crew'),
  ('20000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000003', 'crew');

insert into public.tools (id, code, name, retired_at, created_by, created_at) values
  ('30000000-0000-4000-8000-000000000001', 'AG-02', 'Angle grinder', null, '10000000-0000-4000-8000-000000000001', now() - interval '60 days'),
  ('30000000-0000-4000-8000-000000000002', 'CD-07', 'Cordless drill', null, '10000000-0000-4000-8000-000000000001', now() - interval '60 days'),
  ('30000000-0000-4000-8000-000000000003', 'PT-04', 'Pipe threader', null, '10000000-0000-4000-8000-000000000001', now() - interval '60 days'),
  ('30000000-0000-4000-8000-000000000004', 'OM-01', 'Old multimeter', now() - interval '30 days', '10000000-0000-4000-8000-000000000001', now() - interval '60 days'),
  ('30000000-0000-4000-8000-000000000005', 'CS-11', 'Circular saw', null, '10000000-0000-4000-8000-000000000001', now() - interval '60 days');

insert into public.checkouts (id, tool_id, person_id, checked_out_at, due_on) values
  ('40000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000002', now() - interval '5 days', public.yard_today() - 3),
  ('40000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000003', now() - interval '1 day', public.yard_today() + 1);

-- ===========================================================================
-- crew C: checkout column lockdown and forcing trigger
-- ===========================================================================
set local role authenticated;
set local request.jwt.claims = '{"sub":"10000000-0000-4000-8000-000000000002","role":"authenticated","session_id":"20000000-0000-4000-8000-000000000003"}';

select throws_ok($$insert into public.checkouts (tool_id, due_on, checked_out_at) values ('30000000-0000-4000-8000-000000000001', public.yard_today() + 2, now() - interval '3 days')$$, '42501', null, 'crew: backdated checked_out_at is rejected (column grant)');
select throws_ok($$insert into public.checkouts (tool_id, due_on, is_demo) values ('30000000-0000-4000-8000-000000000001', public.yard_today() + 2, true)$$, '42501', null, 'crew: is_demo is rejected (column grant)');
select throws_ok($$insert into public.checkouts (tool_id, due_on, checked_in_by) values ('30000000-0000-4000-8000-000000000001', public.yard_today() + 2, '10000000-0000-4000-8000-000000000002')$$, '42501', null, 'crew: checked_in_by is rejected (column grant)');
select throws_ok($$insert into public.checkouts (tool_id, due_on, person_id) values ('30000000-0000-4000-8000-000000000001', public.yard_today() + 2, '10000000-0000-4000-8000-000000000003')$$, '42501', null, 'crew: person_id is rejected (column grant)');
select throws_ok($$insert into public.checkouts (tool_id, due_on, checked_in_at) values ('30000000-0000-4000-8000-000000000001', public.yard_today() + 2, now())$$, '42501', null, 'crew: checked_in_at is rejected (column grant)');
select throws_ok($$insert into public.checkouts (id, tool_id, due_on) values (gen_random_uuid(), '30000000-0000-4000-8000-000000000001', public.yard_today() + 2)$$, '42501', null, 'crew: id is rejected (column grant)');

select lives_ok($$insert into public.checkouts (tool_id, due_on) values ('30000000-0000-4000-8000-000000000001', public.yard_today() + 2)$$, 'crew: plain (tool_id, due_on) checkout succeeds');
select is(
  (select person_id from public.checkouts where tool_id = '30000000-0000-4000-8000-000000000001' and checked_in_at is null),
  '10000000-0000-4000-8000-000000000002'::uuid,
  'crew: trigger forces person_id = auth.uid()'
);
select ok(
  (select abs(extract(epoch from (checked_out_at - now()))) < 5
   from public.checkouts where tool_id = '30000000-0000-4000-8000-000000000001' and checked_in_at is null),
  'crew: trigger forces checked_out_at = now()'
);
select is(
  (select is_demo from public.checkouts where tool_id = '30000000-0000-4000-8000-000000000001' and checked_in_at is null),
  false,
  'crew: trigger forces is_demo = false'
);
select ok(
  (select checked_in_by is null from public.checkouts where tool_id = '30000000-0000-4000-8000-000000000001' and checked_in_at is null),
  'crew: trigger forces checked_in_at / checked_in_by = null'
);

select throws_ok($$insert into public.checkouts (tool_id, due_on) values ('30000000-0000-4000-8000-000000000005', public.yard_today() - 1)$$, 'P0001', 'BAD_DATE', 'crew: due_on in the past raises BAD_DATE');
select throws_ok($$insert into public.checkouts (tool_id, due_on) values ('30000000-0000-4000-8000-000000000004', public.yard_today() + 1)$$, 'P0001', 'TOOL_RETIRED', 'crew: checkout of a retired tool raises TOOL_RETIRED');
select lives_ok($$insert into public.checkouts (tool_id, due_on) values ('30000000-0000-4000-8000-000000000005', public.yard_today())$$, 'crew: due today is allowed');

-- ===========================================================================
-- crew C2: race guard and NOT_YOURS
-- ===========================================================================
set local request.jwt.claims = '{"sub":"10000000-0000-4000-8000-000000000003","role":"authenticated","session_id":"20000000-0000-4000-8000-000000000004"}';

select throws_ok(
  $$insert into public.checkouts (tool_id, due_on) values ('30000000-0000-4000-8000-000000000001', public.yard_today() + 1)$$,
  '23505',
  'duplicate key value violates unique constraint "checkouts_one_open_per_tool"',
  'crew2: second open checkout of the same tool fails on checkouts_one_open_per_tool'
);
select throws_ok($$select * from public.check_in_tool('30000000-0000-4000-8000-000000000001')$$, 'P0001', 'NOT_YOURS', 'crew2: checking in someone else''s tool raises NOT_YOURS');

-- ===========================================================================
-- crew C: check-in, crew_tools search
-- ===========================================================================
set local request.jwt.claims = '{"sub":"10000000-0000-4000-8000-000000000002","role":"authenticated","session_id":"20000000-0000-4000-8000-000000000003"}';

select is(
  (select checked_in_by from public.check_in_tool('30000000-0000-4000-8000-000000000001')),
  '10000000-0000-4000-8000-000000000002'::uuid,
  'crew: check_in_tool() closes own checkout and sets checked_in_by'
);
select is((select status from public.crew_tools('AG-02')), 'available', 'crew: checked-in tool is available again');
select throws_ok($$select * from public.check_in_tool('30000000-0000-4000-8000-000000000001')$$, 'P0001', 'NOT_YOURS', 'crew: checking in an already-closed checkout raises NOT_YOURS');

select results_eq($$select code, status from public.crew_tools('drill')$$, $$values ('CD-07'::text, 'with_you'::text)$$, 'crew_tools: matches name with ilike');
select results_eq($$select code, status from public.crew_tools('pt-0')$$, $$values ('PT-04'::text, 'checked_out'::text)$$, 'crew_tools: matches code case-insensitively');
select is((select count(*) from public.crew_tools('%')), 0::bigint, 'crew_tools: % is matched literally');
select is((select count(*) from public.crew_tools('_')), 0::bigint, 'crew_tools: _ is matched literally');
select is((select count(*) from public.crew_tools(null)), 4::bigint, 'crew_tools: null q returns every active tool');
select is((select count(*) from public.crew_tools('  saw ')), 1::bigint, 'crew_tools: q is trimmed');

set local request.jwt.claims = '{"role":"authenticated"}';
select throws_ok($$select count(*) from public.crew_tools('')$$, 'P0001', 'NOT_SIGNED_IN', 'crew_tools: no sub raises NOT_SIGNED_IN');
select throws_ok($$select * from public.check_in_tool('30000000-0000-4000-8000-000000000001')$$, 'P0001', 'NOT_SIGNED_IN', 'check_in_tool: no sub raises NOT_SIGNED_IN');

-- ===========================================================================
-- manager M: tools column lockdown, forcing, unique code, own checkout,
-- retire_tool
-- ===========================================================================
set local request.jwt.claims = '{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated","session_id":"20000000-0000-4000-8000-000000000001"}';

select throws_ok($$insert into public.tools (code, name, created_by) values ('ZZ-1', 'X', '10000000-0000-4000-8000-000000000002')$$, '42501', null, 'manager: tools.created_by is rejected (column grant)');
select throws_ok($$insert into public.tools (code, name, is_demo) values ('ZZ-2', 'X', true)$$, '42501', null, 'manager: tools.is_demo is rejected (column grant)');
select throws_ok($$insert into public.tools (code, name, retired_at) values ('ZZ-3', 'X', now())$$, '42501', null, 'manager: tools.retired_at is rejected (column grant)');
select throws_ok($$insert into public.tools (code, name, created_at) values ('ZZ-4', 'X', now() - interval '1 year')$$, '42501', null, 'manager: tools.created_at is rejected (column grant)');

select lives_ok($$insert into public.tools (code, name) values (' zz-9 ', ' Test saw ')$$, 'manager: tools insert (code, name) succeeds');
select is((select code from public.tools where name = 'Test saw'), 'ZZ-9', 'manager: trigger trims and uppercases the code');
select is((select created_by from public.tools where code = 'ZZ-9'), '10000000-0000-4000-8000-000000000001'::uuid, 'manager: trigger forces created_by = auth.uid()');
select ok(
  (select not is_demo and retired_at is null and created_at = now() from public.tools where code = 'ZZ-9'),
  'manager: trigger forces is_demo = false, retired_at = null, created_at = now()'
);
select throws_ok(
  $$insert into public.tools (code, name) values ('zz-9', 'Other saw')$$,
  '23505',
  'duplicate key value violates unique constraint "tools_code_upper_key"',
  'manager: duplicate code (case-insensitive) fails on tools_code_upper_key'
);

select lives_ok($$insert into public.checkouts (tool_id, due_on) values ('30000000-0000-4000-8000-000000000001', public.yard_today() + 1)$$, 'manager: checks out a tool for himself');
select is(
  (select person_id from public.checkouts where tool_id = '30000000-0000-4000-8000-000000000001' and checked_in_at is null),
  '10000000-0000-4000-8000-000000000001'::uuid,
  'manager: own checkout is forced to person_id = auth.uid()'
);
select throws_ok($$select * from public.check_in_tool('30000000-0000-4000-8000-000000000002')$$, 'P0001', 'NOT_YOURS', 'manager: cannot check in a crew member''s tool (story 5)');

select throws_ok($$select * from public.retire_tool('30000000-0000-4000-8000-000000000002')$$, 'P0001', 'TOOL_CHECKED_OUT', 'manager: retire_tool() of a checked-out tool raises TOOL_CHECKED_OUT');
select throws_ok($$select * from public.retire_tool('30000000-0000-4000-8000-0000000000ff')$$, 'P0001', 'NOT_FOUND', 'manager: retire_tool() of a missing tool raises NOT_FOUND');
select ok(
  (select retired_at is not null from public.retire_tool((select id from public.tools where code = 'ZZ-9'))),
  'manager: retire_tool() retires an available tool'
);
select is(
  (select retired_at from public.retire_tool((select id from public.tools where code = 'ZZ-9'))),
  (select retired_at from public.tools where code = 'ZZ-9'),
  'manager: retire_tool() is idempotent on an already-retired tool'
);

-- crew no longer sees retired tools in the pick list
set local request.jwt.claims = '{"sub":"10000000-0000-4000-8000-000000000002","role":"authenticated","session_id":"20000000-0000-4000-8000-000000000003"}';
select ok(
  not exists (select 1 from public.crew_tools('') where code in ('ZZ-9', 'OM-01')),
  'crew: crew_tools() excludes retired tools'
);

reset role;

-- ===========================================================================
-- Demo-seed path (non-authenticated role): values are kept; retired guard
-- still applies to open rows but not to closed history rows.
-- ===========================================================================
insert into public.tools (id, code, name, created_by, created_at, is_demo) values
  ('30000000-0000-4000-8000-000000000006', 'sd-01', 'Seed drill', '10000000-0000-4000-8000-000000000001', now() - interval '20 days', true);
insert into public.checkouts (id, tool_id, person_id, checked_out_at, due_on, is_demo) values
  ('40000000-0000-4000-8000-000000000009', '30000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000003', now() - interval '4 days', public.yard_today() - 2, true);

select ok(
  (select t.is_demo and t.code = 'SD-01' and t.created_at <= now() - interval '19 days'
          and c.is_demo and c.person_id = '10000000-0000-4000-8000-000000000003'
          and c.checked_out_at <= now() - interval '3 days'
   from public.checkouts c join public.tools t on t.id = c.tool_id
   where c.id = '40000000-0000-4000-8000-000000000009'),
  'seed path (postgres): is_demo, person_id and backdated timestamps are kept; code still normalized'
);
select throws_ok(
  $$insert into public.checkouts (tool_id, person_id, checked_out_at, due_on) values ('30000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000003', now(), public.yard_today())$$,
  'P0001', 'TOOL_RETIRED', 'seed path (postgres): open checkout of a retired tool still raises TOOL_RETIRED'
);
select lives_ok(
  $$insert into public.checkouts (tool_id, person_id, checked_out_at, due_on, checked_in_at, checked_in_by) values ('30000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000003', now() - interval '40 days', public.yard_today() - 38, now() - interval '39 days', '10000000-0000-4000-8000-000000000003')$$,
  'seed path (postgres): closed history rows for a retired tool are allowed'
);

select * from finish();
rollback;
