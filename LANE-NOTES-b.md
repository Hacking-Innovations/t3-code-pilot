# Lane B notes: database, sign-in, manager screens (stories 7–12)

Branch `lane-b`, forked from `scaffold` (ddd98ed). Nothing here has been applied to any database or
run against any Supabase project. Applying the migrations to `t3-code-pilot-demo` and running the
demo seed are separate later steps for HI Lead (see "Later steps" below).

## pgTAP suite (Lane B extra suite): not run yet

Docker was not running during this lane, so the suite has only been checked by careful reading.
It has not been executed.

| File | Plan | Covers |
|---|---|---|
| `supabase/tests/database/01_grants.test.sql` | 84 | Every cell of the §2.2 grant table (anon / authenticated / service_role, trigger functions included); no PUBLIC execute; `search_path = ''` on all 13 functions; table and column privileges (insert lockdown `(code, name)` / `(tool_id, due_on)`); view grants; `security_invoker`; RLS enabled; the `checkouts_one_open_per_tool` index |
| `supabase/tests/database/02_rls.test.sql` | 86 | Every §2.3 row as anon, crew, manager, a manager in a crew session, and a manager whose session has no `app_sessions` row (also a missing or malformed `session_id`); `v_*` views return 0 rows unless the session is a real manager session; write attempts fail with 42501; `retire_tool` FORBIDDEN; NOT_YOURS; `crew_tools` has no holder column and hides retired tools |
| `supabase/tests/database/03_lockdown.test.sql` | 47 | Inserting a backdated `checked_out_at`, `is_demo`, `checked_in_by` or `person_id` → 42501; forced values on a plain insert; BAD_DATE; TOOL_RETIRED; 23505 on `checkouts_one_open_per_tool` and `tools_code_upper_key`; check-in; crew_tools search; manager tools insert normalised; retire_tool TOOL_CHECKED_OUT / NOT_FOUND / idempotent |
| `supabase/tests/database/04_people.test.sql` | 24 | `create_first_manager`: success, ROSTER_NOT_EMPTY and INVALID_NAME. `add_crew_person`: FORBIDDEN, NAME_TAKEN (case-insensitive) and always `is_manager = false`. Also covers `sign_in_roster` as anon and the `app_sessions` NOT_A_MANAGER trigger. |
| `supabase/tests/database/90_concurrent_first_run.test.sql` | 6 | Two concurrent first runs, using dblink: the second blocks on the advisory lock and then gets ROSTER_NOT_EMPTY. Exactly one manager is left. |
| `supabase/tests/database/91_retire_vs_checkout.test.sql` | 9 | Retiring while a checkout is in flight, both orders, using dblink. Checkout first means the retire gets TOOL_CHECKED_OUT. Retire first means the checkout gets TOOL_RETIRED. No retired tool ever has an open checkout. |

### How to run it later (only on a local throwaway stack)

```sh
supabase start          # local stack from supabase/config.toml (seed disabled)
supabase db reset       # applies supabase/migrations/20261211*_lane_b_*.sql only
supabase test db        # runs supabase/tests/**/*.test.sql with pg_prove
```

- Files 01–04 run inside `begin … rollback`.
- Files 90 and 91 commit real rows through dblink, so they need an empty roster. If `people` is not
  empty they skip with a diag.
- Files 90 and 91 delete only their own fixed-id rows at the end. Those deletes run only in these two
  local test files.
- dblink connects to the server's own address as the test session sees it
  (`inet_server_addr()` / `inet_server_port()`, falling back to 127.0.0.1:5432) as `postgres` / `postgres`.
  In the Supabase local image `postgres` is not a superuser and 127.0.0.1 is `trust` in pg_hba, so dblink
  needs the docker-network address, where scram-sha-256 makes it use the password. Override with the GUC
  `t3.test_dblink_conn`, for example through `PGOPTIONS`.
- If a run was aborted, run `supabase db reset` again.
- Assumptions about the local stack that have not been checked:
  - `postgres` can `set role` to anon, authenticated and service_role;
  - `postgres` can insert into and delete from `auth.users`;
  - `service_role` has BYPASSRLS.

## Vitest suites

- `tests/auth/**`: getSession, requireManager, role pill per session, signIn, startFirstRun
  (first run only while the roster is empty, plus orphan cleanup), addCrewMember and signOut.
- `tests/manager/**`: every manager page and the layout, as a crew session, as a manager in a crew
  session and as anon. Each shows "This page is for managers", and no manager query runs.
  - addTool: uppercases the code; a taken code shows "already used by"; BAD_CODE; FORBIDDEN.
  - retireTool: "Check it in first"; FORBIDDEN.
  - The view states are tested too.

## Deviations from PLAN.md (one line each)

- `create_first_manager(p_person_id uuid, p_display_name text)` and `add_crew_person(p_person_id uuid, p_display_name text, p_added_by uuid)` take the new auth user id: `people.id` must equal the auth user the server action just created. The grant table is otherwise unchanged.
- `alter default privileges in schema public revoke execute on functions from public` is kept but does nothing: PUBLIC's EXECUTE is a global default. The real lockdown is the explicit per-function revoke, which every future function must repeat.
- The checkout forcing trigger also raises `BAD_DATE` when `due_on < yard_today()`, so Lane D gets a clear code. The RLS policy stays as the backstop.
- The tools trigger trims and uppercases `code` and trims `name` for every caller, not only `authenticated`.
- Additions:
  - the `app_sessions` manager guard also fires on update;
  - check `checked_in_by` requires `checked_in_at`;
  - `v_tool_history` attributes a check-in with no `checked_in_by` to the holder.
- `crew_tools` raises `NOT_SIGNED_IN` when there is no `auth.uid()`.
- `retire_tool` raises `NOT_FOUND` for an unknown id and returns an already-retired tool unchanged.
- `lib/db/types.ts` is hand-written to match the migrations; no local stack was available for `pnpm db:types`. Regenerate it after the first local `supabase db reset`.
- `signIn` exchanges the one-time token with `verifyOtp({ type: 'email', token_hash })`, the form auth-js 2.120 documents; the link itself is `generateLink({ type: 'magiclink' })`.
- `session_id` is read from the access token `verifyOtp` just returned, in the same request.
- Sign-out only ends this device's session (`scope: 'local'`), so another device keeps its own session and acting role.
- The seed SQL cannot read `NEXT_PUBLIC_APP_ENV`, so it uses its own guard. It refuses unless `app.seed_target = 't3-code-pilot-demo'` is set, refuses if any person has `is_demo = false`, and refuses if the 3 demo auth users are missing.
- The seed-people script refuses unless `NEXT_PUBLIC_APP_ENV` is `demo`, refuses `live` explicitly, and requires `DEMO_PROJECT_REF` to match the URL and the `--yes-demo` flag.

## Requests for files Lane B does not own

1. **Scaffold, `app/(app)/layout.tsx`:** pass the overdue nav count to the shell:
   `counts={{ overdue: session.actingRole === "manager" ? await getOverdueCount() : undefined }}`
   (`getOverdueCount` is in `lib/queries/manager.ts`; it reads `v_overdue`).
2. **Scaffold, `components/ui/dialog.tsx`:** the overlay is `bg-black/10`. Frames M07, M09 and M10 show a dark
   scrim, about `bg-black/55`.
3. **Lane A, sign-in page:**
   - Use `getRoster()` from `lib/auth/session.ts`. It **throws** on a database error, so an empty list
     always means first run. Give the page an `error.tsx`.
   - `signIn` and `startFirstRun` never redirect. Navigate on `{ ok: true }`: a manager goes to
     `/manager/who-has-what`, crew to `/find`.
4. **Lane D:** the contract is unchanged.
   - Index `checkouts_one_open_per_tool` (23505).
   - Errors arrive as `error.message === 'TOOL_RETIRED'` / `'BAD_DATE'` with code `P0001`.
   - Insert `(tool_id, due_on)` only.
5. **HI Lead, hosted demo and live projects:** turn off "Allow new users to sign up" in Auth settings, to match
   `enable_signup = false` in `supabase/config.toml`. Sign-in uses the admin API only.

## Later steps (HI Lead, not done in this lane)

1. Run the pgTAP suite on a local throwaway stack (above) and fix anything it finds.
2. Apply `supabase/migrations` to `t3-code-pilot-demo`.
3. Seed demo only:
   - `NEXT_PUBLIC_APP_ENV=demo DEMO_PROJECT_REF=<demo ref> npx tsx scripts/DEMO-ONLY-seed-people.ts --yes-demo`
     (server env holds the service-role key; it is never printed);
   - then `psql "$DEMO_DB_URL" -v ON_ERROR_STOP=1 -c "set app.seed_target = 't3-code-pilot-demo'" -f supabase/seed/DEMO-ONLY-seed.sql`.
4. Regenerate `lib/db/types.ts` with `pnpm db:types` against the local stack and diff it against the hand-written file.
