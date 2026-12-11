-- DEMO DATA ONLY — t3-code-pilot-demo — never run against any other project
--
-- ############################################################################
-- ##  NOT a migration. Not referenced by app code, CI, verify or the live   ##
-- ##  deploy. t3-code-pilot-live is NEVER seeded. Plan §2.6.                ##
-- ############################################################################
--
-- Run once, by hand, by Lane B, against the demo project only, after Johnny's
-- DB tap and AFTER scripts/DEMO-ONLY-seed-people.ts has created the three demo
-- auth users:
--
--   psql "$DEMO_DB_URL" -v ON_ERROR_STOP=1 \
--     -c "set app.seed_target = 't3-code-pilot-demo'" \
--     -f supabase/seed/DEMO-ONLY-seed.sql
--
-- The first statement refuses to run unless:
--   * app.seed_target is exactly 't3-code-pilot-demo' (set by the -c above);
--   * no people row has is_demo = false (a real roster means this is not the demo DB);
--   * the three demo auth users exist with their synthetic <id>@people.invalid emails.
--
-- Idempotent: fixed ids + `on conflict do nothing`; re-running adds nothing.
-- No deletes, no updates, no unseed (Q2). Every row is_demo = true.
-- Dates are relative to public.yard_today() (America/Denver), so the overdue
-- examples are overdue on the day it runs. It runs as postgres (not
-- `authenticated`), so the forcing triggers on tools/checkouts do not fire;
-- every checkout satisfies due_on >= (checked_out_at at time zone 'America/Denver')::date.
--
-- People:  Alex R. (crew) · Sam K. (crew) · Jordan P. (manager + crew)
-- Open:    CD-07 Alex due −3d · HD-05 Sam due −2d · PT-04 Sam due +1d ·
--          LL-03 Jordan due +3d · ID-08 Sam due +4d
-- PT-04 history (frame M05): added −21d by Jordan; Alex out −14d due −13d, in −13d;
--          Jordan out −11d due −7d, in −7d; Sam out −5d due +1d (open).
-- HS-02 Hole saw kit is never checked out. OM-01 Old multimeter is retired.

-- 1. Guard ------------------------------------------------------------------
do $guard$
begin
  if current_setting('app.seed_target', true) is distinct from 't3-code-pilot-demo' then
    raise exception 'DEMO-ONLY seed refused: app.seed_target is not t3-code-pilot-demo (see the header of this file)';
  end if;

  if exists (select 1 from public.people where is_demo = false) then
    raise exception 'DEMO-ONLY seed refused: this database has real (is_demo = false) people, so it is not the demo project';
  end if;

  if (
    select count(*)
    from auth.users u
    where (u.id, lower(u.email)) in (
      ('0d000000-0000-4000-8000-000000000001'::uuid, '0d000000-0000-4000-8000-000000000001@people.invalid'),
      ('0d000000-0000-4000-8000-000000000002'::uuid, '0d000000-0000-4000-8000-000000000002@people.invalid'),
      ('0d000000-0000-4000-8000-000000000003'::uuid, '0d000000-0000-4000-8000-000000000003@people.invalid')
    )
  ) <> 3 then
    raise exception 'DEMO-ONLY seed refused: the 3 demo auth users are missing; run scripts/DEMO-ONLY-seed-people.ts --yes-demo first';
  end if;
end
$guard$;

-- 2. Data (one DO block = one atomic statement) ------------------------------
do $seed$
declare
  c_tz      constant text := 'America/Denver';
  v_today   constant date := public.yard_today();

  c_alex    constant uuid := '0d000000-0000-4000-8000-000000000001';
  c_sam     constant uuid := '0d000000-0000-4000-8000-000000000002';
  c_jordan  constant uuid := '0d000000-0000-4000-8000-000000000003';

  v_ag02 uuid; v_cd07 uuid; v_cs11 uuid; v_hd05 uuid; v_hs02 uuid;
  v_id08 uuid; v_iw12 uuid; v_ll03 uuid; v_pt04 uuid; v_om01 uuid;

  v_id08_out timestamptz;
begin
  -- Belt and braces: the guard above is a separate statement.
  if current_setting('app.seed_target', true) is distinct from 't3-code-pilot-demo' then
    raise exception 'DEMO-ONLY seed refused: app.seed_target is not t3-code-pilot-demo';
  end if;

  -- People ------------------------------------------------------------------
  insert into public.people (id, display_name, initials, is_manager, is_demo, created_at) values
    (c_alex,   'Alex R.',   'AR', false, true, ((v_today - 30)::timestamp + time '08:00') at time zone c_tz),
    (c_sam,    'Sam K.',    'SK', false, true, ((v_today - 30)::timestamp + time '08:05') at time zone c_tz),
    (c_jordan, 'Jordan P.', 'JP', true,  true, ((v_today - 30)::timestamp + time '07:55') at time zone c_tz)
  on conflict do nothing;

  -- Tools (created by Jordan, in the past) -----------------------------------
  insert into public.tools (id, code, name, retired_at, created_by, created_at, is_demo) values
    ('0d000000-0000-4000-8000-0000000a0001', 'AG-02', 'Angle grinder',  null, c_jordan, ((v_today - 28)::timestamp + time '09:10') at time zone c_tz, true),
    ('0d000000-0000-4000-8000-0000000a0002', 'CD-07', 'Cordless drill', null, c_jordan, ((v_today - 28)::timestamp + time '09:12') at time zone c_tz, true),
    ('0d000000-0000-4000-8000-0000000a0003', 'CS-11', 'Circular saw',   null, c_jordan, ((v_today - 27)::timestamp + time '10:30') at time zone c_tz, true),
    ('0d000000-0000-4000-8000-0000000a0004', 'HD-05', 'Hammer drill',   null, c_jordan, ((v_today - 27)::timestamp + time '10:34') at time zone c_tz, true),
    ('0d000000-0000-4000-8000-0000000a0005', 'HS-02', 'Hole saw kit',   null, c_jordan, ((v_today - 26)::timestamp + time '08:45') at time zone c_tz, true),
    ('0d000000-0000-4000-8000-0000000a0006', 'ID-08', 'Impact driver',  null, c_jordan, ((v_today - 26)::timestamp + time '08:47') at time zone c_tz, true),
    ('0d000000-0000-4000-8000-0000000a0007', 'IW-12', 'Impact wrench',  null, c_jordan, ((v_today - 25)::timestamp + time '14:20') at time zone c_tz, true),
    ('0d000000-0000-4000-8000-0000000a0008', 'LL-03', 'Laser level',    null, c_jordan, ((v_today - 25)::timestamp + time '14:25') at time zone c_tz, true),
    ('0d000000-0000-4000-8000-0000000a0009', 'PT-04', 'Pipe threader',  null, c_jordan, ((v_today - 21)::timestamp + time '10:02') at time zone c_tz, true),
    ('0d000000-0000-4000-8000-0000000a000a', 'OM-01', 'Old multimeter',
       ((v_today - 20)::timestamp + time '16:00') at time zone c_tz,
       c_jordan, ((v_today - 30)::timestamp + time '09:00') at time zone c_tz, true)
  on conflict do nothing;

  -- Resolve ids by code (a code may already exist under another id; reuse it).
  select id into strict v_ag02 from public.tools where upper(code) = 'AG-02';
  select id into strict v_cd07 from public.tools where upper(code) = 'CD-07';
  select id into strict v_cs11 from public.tools where upper(code) = 'CS-11';
  select id into strict v_hd05 from public.tools where upper(code) = 'HD-05';
  select id into strict v_hs02 from public.tools where upper(code) = 'HS-02';
  select id into strict v_id08 from public.tools where upper(code) = 'ID-08';
  select id into strict v_iw12 from public.tools where upper(code) = 'IW-12';
  select id into strict v_ll03 from public.tools where upper(code) = 'LL-03';
  select id into strict v_pt04 from public.tools where upper(code) = 'PT-04';
  select id into strict v_om01 from public.tools where upper(code) = 'OM-01';

  -- Closed checkouts (history; "Last moved" varies) --------------------------
  insert into public.checkouts (id, tool_id, person_id, checked_out_at, due_on, checked_in_at, checked_in_by, is_demo) values
    -- PT-04, frame M05: Alex out −14d due −13d, in −13d
    ('0d000000-0000-4000-8000-0000000c0001', v_pt04, c_alex,
       ((v_today - 14)::timestamp + time '07:05') at time zone c_tz, v_today - 13,
       ((v_today - 13)::timestamp + time '15:20') at time zone c_tz, c_alex, true),
    -- PT-04, frame M05: Jordan out −11d due −7d, in −7d
    ('0d000000-0000-4000-8000-0000000c0002', v_pt04, c_jordan,
       ((v_today - 11)::timestamp + time '06:55') at time zone c_tz, v_today - 7,
       ((v_today - 7)::timestamp + time '16:40') at time zone c_tz, c_jordan, true),
    -- OM-01 before it was retired
    ('0d000000-0000-4000-8000-0000000c0003', v_om01, c_alex,
       ((v_today - 25)::timestamp + time '07:30') at time zone c_tz, v_today - 24,
       ((v_today - 24)::timestamp + time '15:45') at time zone c_tz, c_alex, true),
    -- AG-02 Alex out −10d, in −9d
    ('0d000000-0000-4000-8000-0000000c0004', v_ag02, c_alex,
       ((v_today - 10)::timestamp + time '07:15') at time zone c_tz, v_today - 9,
       ((v_today - 9)::timestamp + time '15:05') at time zone c_tz, c_alex, true),
    -- IW-12 Sam out −8d, in −6d
    ('0d000000-0000-4000-8000-0000000c0005', v_iw12, c_sam,
       ((v_today - 8)::timestamp + time '06:50') at time zone c_tz, v_today - 6,
       ((v_today - 6)::timestamp + time '16:10') at time zone c_tz, c_sam, true),
    -- CS-11 Jordan out −3d, in −2d
    ('0d000000-0000-4000-8000-0000000c0006', v_cs11, c_jordan,
       ((v_today - 3)::timestamp + time '07:40') at time zone c_tz, v_today - 2,
       ((v_today - 2)::timestamp + time '14:30') at time zone c_tz, c_jordan, true)
  on conflict do nothing;

  -- Open checkouts ------------------------------------------------------------
  -- ID-08 goes out "today, earlier": never in the future, even if the seed runs at dawn.
  v_id08_out := least(now() - interval '1 minute', (v_today::timestamp + time '06:40') at time zone c_tz);

  insert into public.checkouts (id, tool_id, person_id, checked_out_at, due_on, checked_in_at, checked_in_by, is_demo) values
    -- CD-07 Alex: out −7d, due −3d (overdue 3 days)
    ('0d000000-0000-4000-8000-0000000c0101', v_cd07, c_alex,
       ((v_today - 7)::timestamp + time '07:05') at time zone c_tz, v_today - 3, null, null, true),
    -- HD-05 Sam: out −6d, due −2d (overdue 2 days)
    ('0d000000-0000-4000-8000-0000000c0102', v_hd05, c_sam,
       ((v_today - 6)::timestamp + time '07:20') at time zone c_tz, v_today - 2, null, null, true),
    -- PT-04 Sam: out −5d, due +1d (frame M05 "Out now")
    ('0d000000-0000-4000-8000-0000000c0103', v_pt04, c_sam,
       ((v_today - 5)::timestamp + time '07:12') at time zone c_tz, v_today + 1, null, null, true),
    -- LL-03 Jordan: out −4d, due +3d
    ('0d000000-0000-4000-8000-0000000c0104', v_ll03, c_jordan,
       ((v_today - 4)::timestamp + time '06:50') at time zone c_tz, v_today + 3, null, null, true),
    -- ID-08 Sam: out today (earlier), due +4d
    ('0d000000-0000-4000-8000-0000000c0105', v_id08, c_sam,
       v_id08_out, v_today + 4, null, null, true)
  on conflict do nothing;

  -- HS-02 (v_hs02, resolved above only to assert it exists) is deliberately never checked out.

  raise notice 'DEMO-ONLY seed applied (or already present) on t3-code-pilot-demo; yard today = %', v_today;
end
$seed$;
