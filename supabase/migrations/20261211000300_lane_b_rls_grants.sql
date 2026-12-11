-- Lane B · 3/4 · function grants, table grants, RLS policies.
-- Additive only. PLAN.md Revision 2 §2.2 (grant table) and §2.3 (row rules).

-- ===========================================================================
-- Function grants (§2.2). Revoke from everyone, then grant exactly the table:
--
-- | function                              | anon | authenticated | service_role |
-- |---------------------------------------|------|---------------|--------------|
-- | sign_in_roster()                      | yes  | yes           | yes          |
-- | is_manager()                          | no   | yes           | yes          |
-- | my_acting_role()                      | no   | yes           | yes          |
-- | yard_today()                          | no   | yes           | yes          |
-- | crew_tools(text)                      | no   | yes           | yes          |
-- | check_in_tool(uuid)                   | no   | yes           | yes          |
-- | retire_tool(uuid)                     | no   | yes           | yes          |
-- | create_first_manager(uuid, text)      | no   | no            | yes          |
-- | add_crew_person(uuid, text, uuid)     | no   | no            | yes          |
-- | trigger functions                     | no   | no            | no (owner)   |
-- ===========================================================================

revoke execute on function public.sign_in_roster() from public, anon, authenticated;
revoke execute on function public.is_manager() from public, anon, authenticated;
revoke execute on function public.my_acting_role() from public, anon, authenticated;
revoke execute on function public.yard_today() from public, anon, authenticated;
revoke execute on function public.crew_tools(text) from public, anon, authenticated;
revoke execute on function public.check_in_tool(uuid) from public, anon, authenticated;
revoke execute on function public.retire_tool(uuid) from public, anon, authenticated;
revoke execute on function public.create_first_manager(uuid, text) from public, anon, authenticated;
revoke execute on function public.add_crew_person(uuid, text, uuid) from public, anon, authenticated;

revoke execute on function public.checkouts_force_insert() from public, anon, authenticated, service_role;
revoke execute on function public.checkouts_retired_guard() from public, anon, authenticated, service_role;
revoke execute on function public.tools_force_insert() from public, anon, authenticated, service_role;
revoke execute on function public.app_sessions_manager_guard() from public, anon, authenticated, service_role;

grant execute on function public.sign_in_roster() to anon, authenticated, service_role;
grant execute on function public.is_manager() to authenticated, service_role;
grant execute on function public.my_acting_role() to authenticated, service_role;
grant execute on function public.yard_today() to authenticated, service_role;
grant execute on function public.crew_tools(text) to authenticated, service_role;
grant execute on function public.check_in_tool(uuid) to authenticated, service_role;
grant execute on function public.retire_tool(uuid) to authenticated, service_role;
grant execute on function public.create_first_manager(uuid, text) to service_role;
grant execute on function public.add_crew_person(uuid, text, uuid) to service_role;

-- ===========================================================================
-- Table grants (§2.1 column lockdown, §2.3). anon: nothing. authenticated:
-- only what the policies allow. No UPDATE/DELETE/TRUNCATE for anon or
-- authenticated anywhere. service_role keeps full access (signIn writes
-- app_sessions; the demo seed writes everything).
-- ===========================================================================

revoke all on all tables in schema public from anon;

revoke all on table public.people from public, anon, authenticated;
revoke all on table public.app_sessions from public, anon, authenticated;
revoke all on table public.tools from public, anon, authenticated;
revoke all on table public.checkouts from public, anon, authenticated;

grant select on table public.people to authenticated;

grant select on table public.tools to authenticated;
grant insert (code, name) on table public.tools to authenticated;

grant select on table public.checkouts to authenticated;
grant insert (tool_id, due_on) on table public.checkouts to authenticated;

-- app_sessions: nothing for anon/authenticated (revoked above).

grant all on table public.people to service_role;
grant all on table public.app_sessions to service_role;
grant all on table public.tools to service_role;
grant all on table public.checkouts to service_role;

-- ===========================================================================
-- RLS policies (§2.3). All `to authenticated`; anon has no grants at all.
-- app_sessions has RLS on and no policies.
-- ===========================================================================

create policy people_select_own_or_manager
  on public.people
  for select
  to authenticated
  using (id = (select auth.uid()) or (select public.is_manager()));

create policy tools_select_active_or_manager
  on public.tools
  for select
  to authenticated
  using (retired_at is null or (select public.is_manager()));

create policy tools_insert_manager
  on public.tools
  for insert
  to authenticated
  with check ((select public.is_manager()));

create policy checkouts_select_own_or_manager
  on public.checkouts
  for select
  to authenticated
  using (person_id = (select auth.uid()) or (select public.is_manager()));

create policy checkouts_insert_own_open
  on public.checkouts
  for insert
  to authenticated
  with check (
    person_id = (select auth.uid())
    and checked_in_at is null
    and due_on >= (select public.yard_today())
  );
