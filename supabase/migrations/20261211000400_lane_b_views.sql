-- Lane B · 4/4 · manager read views.
-- Additive only. PLAN.md Revision 2 §2.3; columns exactly as lib/db/types.ts.
-- Each view is security_invoker (RLS of the caller applies) AND filters on
-- public.is_manager() in its body, so a crew JWT (including a manager's
-- crew-only session) gets zero rows, not just its own.

-- Open checkouts with tool + person. days_late = 0 when not late.
create view public.v_who_has_what
with (security_invoker = true)
as
select c.id                                    as checkout_id,
       c.tool_id,
       t.code                                  as tool_code,
       t.name                                  as tool_name,
       c.person_id,
       p.display_name                          as person_name,
       p.initials                              as person_initials,
       c.checked_out_at,
       c.due_on,
       greatest(public.yard_today() - c.due_on, 0) as days_late
from public.checkouts c
join public.tools t on t.id = c.tool_id
join public.people p on p.id = c.person_id
where c.checked_in_at is null
  and public.is_manager()
order by c.due_on, t.code;

-- Open checkouts past due, oldest due first.
create view public.v_overdue
with (security_invoker = true)
as
select c.id                                    as checkout_id,
       c.tool_id,
       t.code                                  as tool_code,
       t.name                                  as tool_name,
       c.person_id,
       p.display_name                          as person_name,
       p.initials                              as person_initials,
       c.checked_out_at,
       c.due_on,
       greatest(public.yard_today() - c.due_on, 0) as days_late
from public.checkouts c
join public.tools t on t.id = c.tool_id
join public.people p on p.id = c.person_id
where c.checked_in_at is null
  and c.due_on < public.yard_today()
  and public.is_manager()
order by c.due_on, t.code;

-- Event log per tool: added / checked_out / checked_in, newest first.
-- A checked_in row with no checked_in_by (seed data) is attributed to the holder.
create view public.v_tool_history
with (security_invoker = true)
as
select h.tool_id,
       h.event,
       h.event_at,
       h.actor_id,
       h.actor_name,
       h.actor_initials,
       h.checkout_id,
       h.due_on,
       h.is_open
from (
  select t.id                 as tool_id,
         'added'::text        as event,
         t.created_at         as event_at,
         t.created_by         as actor_id,
         p.display_name       as actor_name,
         p.initials           as actor_initials,
         null::uuid           as checkout_id,
         null::date           as due_on,
         false                as is_open
  from public.tools t
  join public.people p on p.id = t.created_by

  union all

  select c.tool_id,
         'checked_out'::text,
         c.checked_out_at,
         c.person_id,
         p.display_name,
         p.initials,
         c.id,
         c.due_on,
         c.checked_in_at is null
  from public.checkouts c
  join public.people p on p.id = c.person_id

  union all

  select c.tool_id,
         'checked_in'::text,
         c.checked_in_at,
         coalesce(c.checked_in_by, c.person_id),
         p.display_name,
         p.initials,
         c.id,
         null::date,
         false
  from public.checkouts c
  join public.people p on p.id = coalesce(c.checked_in_by, c.person_id)
  where c.checked_in_at is not null
) h
where public.is_manager()
order by h.event_at desc, h.event;

-- People with role labels.
create view public.v_crew
with (security_invoker = true)
as
select p.id,
       p.display_name,
       p.initials,
       p.is_manager,
       case when p.is_manager then 'Manager + Crew member' else 'Crew member' end as role_label,
       p.created_at
from public.people p
where public.is_manager()
order by p.display_name;

-- All tools with status, holder and last moved.
create view public.v_tools_admin
with (security_invoker = true)
as
select t.id,
       t.code,
       t.name,
       t.retired_at,
       t.created_at,
       t.created_by,
       cb.display_name                                   as created_by_name,
       case
         when t.retired_at is not null then 'retired'
         when oc.id is null then 'available'
         when oc.due_on < public.yard_today() then 'overdue'
         else 'checked_out'
       end                                               as status,
       oc.person_id                                      as holder_id,
       h.display_name                                    as holder_name,
       h.initials                                        as holder_initials,
       oc.checked_out_at,
       oc.due_on,
       case
         when oc.id is null then 0
         else greatest(public.yard_today() - oc.due_on, 0)
       end                                               as days_late,
       greatest(t.created_at, t.retired_at, s.last_out_at, s.last_in_at) as last_moved_at,
       s.times_out::integer                              as times_out
from public.tools t
join public.people cb on cb.id = t.created_by
left join public.checkouts oc
  on oc.tool_id = t.id
 and oc.checked_in_at is null
left join public.people h on h.id = oc.person_id
cross join lateral (
  select max(c.checked_out_at) as last_out_at,
         max(c.checked_in_at)  as last_in_at,
         count(*)              as times_out
  from public.checkouts c
  where c.tool_id = t.id
) s
where public.is_manager()
order by t.code;

-- Grants: authenticated may SELECT; nobody else (service_role keeps its own).
revoke all on table public.v_who_has_what from public, anon, authenticated;
revoke all on table public.v_overdue from public, anon, authenticated;
revoke all on table public.v_tool_history from public, anon, authenticated;
revoke all on table public.v_crew from public, anon, authenticated;
revoke all on table public.v_tools_admin from public, anon, authenticated;

grant select on table public.v_who_has_what to authenticated;
grant select on table public.v_overdue to authenticated;
grant select on table public.v_tool_history to authenticated;
grant select on table public.v_crew to authenticated;
grant select on table public.v_tools_admin to authenticated;
