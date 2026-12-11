# PLAN — Tool Checkout rebuild (Spice Run Test 1)

Next.js (App Router) + shadcn/ui (Tailwind v4) + Supabase. Built by four parallel lanes after one shared scaffold.
Sources: `docs/stories.md` (12 approved stories) and `docs/paper/*.png` (37 Paper frames).

---

## Revision 2 changelog

The HI Lead plan check passed this plan with fixes. Johnny (Owner) approved the database and sign-in plan on the condition that those fixes and his settled answers are folded in. Revision 2 does that. Section numbers are unchanged.

**Must fix (all done)**
1. **Function grants are locked down.** §2.2 now has an explicit grant table per function, `revoke execute … from public, anon, authenticated` for each one, and default privileges revoked. B's pgTAP checks every grant.
2. **Checkout insert column abuse is closed.** §2.1/§2.3 add a column-level grant `insert (tool_id, due_on)` and a before-insert trigger that forces `person_id = auth.uid()`, `checked_out_at = now()`, `checked_in_at = null`, `checked_in_by = null` and `is_demo = false` for `authenticated` callers. `tools` insert is hardened the same way.
3. **Live starts empty with no deletes.** Live is a separate, fresh Supabase project (`t3-code-pilot-live`) built only from migrations. `DEMO-ONLY-unseed.sql` and every `delete … where is_demo` step are removed (§2.6, §7).
4. **First-run is enforced in the database.** `create_person` is split into `create_first_manager` (raises `ROSTER_NOT_EMPTY` unless `people` is empty, checked inside the same advisory-locked transaction as the insert) and a manager-only `add_crew_person` (Q3). Orphaned `auth.users` rows are handled server-side (§2.5).
5. **Stories 7–11 have an owner:** Lane B, subagent 3 (Q4, §4).
6. **Merge and deploy wording matches the Owner stops.** Johnny merges and deploys himself. Each needs his own words in chat; a PR comment or a bot relay is not a yes. Added a read-only main check after each Yes 1 and a live verify after Yes 2 (§5, §7).

**Should fix**
1. Done. The acting role is kept per session in an `app_sessions` table keyed by the JWT `session_id`, not in `app_metadata`. The DB check is still `people.is_manager` AND acting role = manager (§2.2, §2.5). Risk 7 is resolved.
2. Done. Lane D starts right after the scaffold, together with A, B and C. Merge order is unchanged (§4, §5).
3. Done. The race box starts at T0, when the D threads launch. The 2-day box and the $30 cap still govern (§1, §4 Lane D, risk 8).
4. Done. The $30 cap and the 2-day box are hard rules, with stop-and-report thresholds and spend tracking (§1).
5. Done. Added a graft step before the winner confirmation (§6) and a `/blast-radius` check before each merge (§5).
6. Done. The same-person double-tap lookup is written down in Lane D's allowed files: user session only, RLS-scoped (§4).
7. Done. `anon` gets no EXECUTE on `is_manager`, `crew_tools`, `check_in_tool`, `retire_tool` or `yard_today` (§2.2 grant table).
8. Done. `addTool` trims and uppercases the code before validating and saving (§4 Lane B).
9. Done. Frame 19 (M01 manager sign-in desktop) is built by A as part of the sign-in UI (§4).
10. Done. Added a pgTAP/race test for retiring a tool while a checkout is in flight (§2.1, §4 Lane B).
11. Done. Added a client-bundle check for the service-role key name and value. It reports pass/fail only and never prints the value (C check 12, §5 gate).
12. Done. C's throwaway `VF-` tools exist only in the demo DB and are retired at the end. Verify never runs against live (§4 Lane C, §2.5 live-empty rule).

**Settled answers (final, no longer pending)**
- **Q1.** A manager who picks "Crew member" gets a crew-only session. Manager views are blocked by both the server and the database, and the role pill reads "Crew member".
- **Q2.** Live is a separate, fresh Supabase database built only from migrations. There is no unseed or delete step. Previews keep the demo seed, in the demo DB only.
- **Q3.** There is no public "Add your name" path. Johnny adds test crew himself through a manager-only path. The first-run screen works only while the roster is empty.
- **Q4.** Stories 7–11 go to Lane B, subagent 3. A keeps the crew screens and builds frame 19.
- **Q5.** The yard timezone is `America/Denver`.

---

## 1. What we are building

A small phone-first app for a tool crib.

- **Crew members** sign in by picking their name and a role. They can find a tool by typing or from a list, check it out with a required return date, see what they have, and check it back in. If someone else already has the tool, they get a plain "already checked out" message and nothing is saved.
- **A manager** is also crew, so they get all of that plus four manager views: who has what, overdue, a tool's history (with add and retire), and the crew list.
- **Access block.** Crew members who open a manager URL get a friendly "you don't have access" page. The server and the database both enforce that block, so the data is never sent at all. Hiding the nav links is not what protects it.
- **Look.** Previews run on demo data. The look follows the "tool crib signage" design system: white ground, black ink and safety-yellow hang tags.

### In scope (v1)
- Stories 1–12 exactly as approved, including every state drawn in S1–S5 and MS1 (loading, empty, error, offline banner, validation).
- Phone layout (bottom tab bar) and desktop layout (sidebar), per the Paper frames. Manager views get a Table on desktop and a Card list plus Tabs on phone.
- A clearly labeled demo seed (3 people, 10 tools, open and closed checkouts), in the demo project only.
- A visible banner on every screen: "Demo data only" on demo/previews, "Test app" on live (§3).
- A manager-only "Add a test crew member" page (Q3), separate from the story 11 Crew list.

### Out of scope (from stories "Later")
- Reservations, maintenance tickets, photos, camera or barcode scan.
- Reminders (email, SMS, push).
- Multiple yards, approvals, and analytics beyond the overdue list.
- Inventory import.
- Editing or removing people, and adding people other than the first-run case and the manager-only add-test-crew path (§2.5).
- Transfers without check-in.
- Offline *use*. We show an offline banner and disable actions; there is no offline queue.

### Hard rules for every lane
- **Two Supabase projects, strictly separated.**
  - **`t3-code-pilot-demo`** is for all lane work, previews, the demo seed and verify runs.
  - **`t3-code-pilot-live`** is a fresh project built only from migrations. It is touched only in Johnny's deploy step (§5), it is never seeded, and no agent connects to it except for the read-only live verify.
  - Never connect to any client backend or to the Lovable Tool Checkout backend.
- **Database changes are additive only:** new tables, columns, indexes, functions, policies and grants. No `drop`, no rename, no destructive `alter`, and **no delete steps of any kind** (the one exception is the same-request orphan auth-user cleanup in §2.5). Migrations are append-only files.
- **No SQL against any database outside the approved paths.** The approved paths are:
  - (a) a local throwaway Supabase for tests;
  - (b) Lane B applies the migrations to `t3-code-pilot-demo`, in its lane step after Johnny's database tap;
  - (c) Lane B runs the labeled demo seed once, on demo only;
  - (d) migrations are applied to live inside Johnny's deploy step after Yes 2.

  Migrations are written first and applied only at those steps.
- **No secrets anywhere in the repo. The repo is PUBLIC.**
  - Never commit `.env.local` or any `.env*` file other than `.env.example`.
  - No keys, tokens, passwords or `.env` contents in code, PLAN.md, `docs/`, PR bodies or logs. `.env.example` lists variable *names* only.
  - The service-role key is server-only: it never goes in a `NEXT_PUBLIC_` variable and never reaches the client bundle.
- **Accounts.** App code and migrations never create accounts, except on the three server paths in §2.5: first-run, manager add-test-crew, and the labeled demo-only seed script.
- **Merges and deploys are Johnny's.**
  - Johnny merges every PR and runs every production deploy himself.
  - Each one needs **his own words in chat** at that moment. A PR comment, an emoji, a bot approval, an agent's "lgtm" or a relayed message is not a yes.

### Budget and time box (hard rules)
- **$30 total cap** for the whole test, across all tools and services. No spending beyond it, and no new paid plan, add-on or project upgrade, without Johnny's own-words yes in chat.
- **How spend is tracked.** The orchestrator keeps a running spend ledger and posts it in chat at every merge stop and at every stop-and-report. The ledger covers:
  - Grok Build cloud agent usage (from its usage/billing page);
  - Vercel (Hobby; any usage-based charges);
  - Supabase (the demo and live projects on the free tier; any compute or add-on charges);
  - any paid usage by Codex or Antigravity (expected $0: existing plan and free tier).

  Claude Code runs on Johnny's existing Max plan and is logged as $0 marginal.
- **Stop-and-report at $20 spent.** All lanes pause new paid work, and the orchestrator reports the ledger and the remaining work to Johnny. Work continues only on his own-words go-ahead. **Hard stop at $30.**
- **2-day time box.** The box starts when scaffold work starts and ends 48 hours later.
  - At 36 hours, the orchestrator posts a status report.
  - At 48 hours, everything stops and is reported as-is, merged or not.
  - The Lane D 2-hour race box (§4) is a sub-limit inside this box.

---

## 2. Data shape

Yard timezone: **`America/Denver`** (settled, Q5). "Today" and "overdue" are always computed in the yard timezone by `public.yard_today()`.

### 2.1 Tables (all in `public`, all with RLS enabled)

**people**: one row per person who can sign in

| column | type | rule |
|---|---|---|
| id | uuid PK | = `auth.users.id` (FK, on delete restrict) |
| display_name | text not null | 1–40 chars, unique (case-insensitive) |
| initials | text not null | 1–3 chars, e.g. `AR` |
| is_manager | boolean not null default false | manager is always also crew |
| is_demo | boolean not null default false | true only for seed rows (demo DB only) |
| created_at | timestamptz not null default now() | |

**app_sessions**: the acting role per sign-in session (Q1, should-fix 1)

| column | type | rule |
|---|---|---|
| session_id | uuid PK | = the JWT `session_id` claim of the session created at sign-in |
| person_id | uuid not null → people.id | |
| acting_role | text not null | check `in ('crew','manager')` |
| created_at | timestamptz not null default now() | |

- RLS is enabled with no policies, and every privilege is revoked from `anon` and `authenticated`. Only the `signIn` server action writes rows, through the service-role client.
- A `before insert` trigger rejects `acting_role = 'manager'` unless `people.is_manager` is true for `person_id`.
- A session with no row counts as crew.
- To switch roles, you sign out and sign in again, which creates a new session. Each device's session keeps its own role.

**tools**

| column | type | rule |
|---|---|---|
| id | uuid PK default gen_random_uuid() | |
| code | text not null | check `^[A-Z]{1,4}-[0-9]{1,4}$`; unique index on `upper(code)` |
| name | text not null | 1–60 chars |
| retired_at | timestamptz null | null = active |
| created_by | uuid not null → people.id | shown as "Added to tools · Jordan P." in history |
| created_at | timestamptz not null default now() | |
| is_demo | boolean not null default false | |

**checkouts**: one row per check-out; check-in closes the row

| column | type | rule |
|---|---|---|
| id | uuid PK | |
| tool_id | uuid not null → tools.id | |
| person_id | uuid not null → people.id | default `auth.uid()` |
| checked_out_at | timestamptz not null default now() | |
| due_on | date not null | check `due_on >= (checked_out_at at time zone 'America/Denver')::date` |
| checked_in_at | timestamptz null | null = still out |
| checked_in_by | uuid null → people.id | |
| is_demo | boolean not null default false | |

**Race guard (the core invariant).**

```sql
create unique index checkouts_one_open_per_tool on checkouts(tool_id) where checked_in_at is null;
```

At most one open checkout per tool, enforced by Postgres, so two simultaneous inserts cannot both win. The loser gets SQLSTATE `23505` on this index name.

**Column lockdown on insert (must-fix 2).** Two layers:
- **Column grants.**
  - `revoke insert on checkouts from authenticated; grant insert (tool_id, due_on) on checkouts to authenticated;`
  - `revoke insert on tools from authenticated; grant insert (code, name) on tools to authenticated;`

  A client that sends any other column gets a permission error.
- **Forcing triggers** (`before insert`). When `current_user = 'authenticated'`, the trigger overwrites:
  - on `checkouts`: `person_id = auth.uid()`, `checked_out_at = now()`, `checked_in_at = null`, `checked_in_by = null`, `is_demo = false`;
  - on `tools`: `created_by = auth.uid()`, `created_at = now()`, `retired_at = null`, `is_demo = false`.

  The labeled demo seed runs as a non-`authenticated` role, so it can still set `is_demo = true` and relative dates in the demo DB.

A crew member therefore cannot backdate `checked_out_at`, set `is_demo`, or set `checked_in_by`.

**Retire vs. checkout race.**
- The same `before insert` trigger on `checkouts` runs `select … from tools where id = new.tool_id and retired_at is null for share` and raises `TOOL_RETIRED` if no row comes back.
- `retire_tool()` takes `for update` on the same row, so a retire and a checkout on the same tool run one after the other, never at the same time.
- B adds a pgTAP/concurrency test that retires a tool while a checkout is in flight (should-fix 10). Either the checkout wins and the retire raises `TOOL_CHECKED_OUT`, or the retire wins and the checkout raises `TOOL_RETIRED`. A retired tool never ends up with an open checkout.

### 2.2 Helper functions (all `set search_path = ''`)
- **`is_manager() → boolean`.** `security definer`, `stable`.
  - True only if `people.is_manager` is true for `auth.uid()` **and** there is an `app_sessions` row with `session_id = (auth.jwt()->>'session_id')::uuid`, `person_id = auth.uid()` and `acting_role = 'manager'`.
  - So a manager who signed in as "Crew member" has a crew-only session, and RLS blocks it (Q1).
- **`my_acting_role() → text`.** `security definer`, `stable`. Returns `'manager'` or `'crew'` for the current JWT session. The server uses it to build `Session.actingRole` and the role pill.
- **`yard_today() → date`.**
- **`crew_tools(q text default '') → table(id, code, name, status)`.** `security definer`, requires `auth.uid()`.
  - Excludes retired tools. `status ∈ {available, checked_out, with_you}`.
  - **Never returns who holds a tool** (story 6: no holder leak).
  - Matches `q` against name or code with `ilike`.
- **`sign_in_roster() → table(id, display_name, initials, is_manager)`.** `security definer`. Feeds the name picker and returns nothing else.
- **`create_first_manager(p_display_name text) → people`.** `security definer`. Used for first run only.
  - Takes `pg_advisory_xact_lock`, then checks that `people` is empty, **inside the same transaction as the insert**.
  - If the roster is empty, it inserts the person with `is_manager = true`.
  - Otherwise it raises `ROSTER_NOT_EMPTY` and inserts nothing.

  So two simultaneous first sign-ins cannot both become manager, and a later call can never add anyone.
- **`add_crew_person(p_display_name text, p_added_by uuid) → people`.** `security definer`. This is the manager-only add-test-crew path (Q3).
  - Takes the same advisory lock.
  - Raises `FORBIDDEN` unless `p_added_by` is a person with `is_manager = true`.
  - Always inserts `is_manager = false`. Raises `NAME_TAKEN` on a duplicate name.
- **`check_in_tool(p_tool_id uuid) → checkouts`.** `security definer`.
  - Closes the open checkout only if `person_id = auth.uid()`, and sets `checked_in_by = auth.uid()`.
  - Otherwise it raises `NOT_YOURS` (S5 "This tool isn't checked out to you"). Managers follow the same rule, per story 5.
- **`retire_tool(p_tool_id uuid) → tools`.** `security definer`.
  - Raises `FORBIDDEN` unless `is_manager()`.
  - Raises `TOOL_CHECKED_OUT` if there is an open checkout (M10 "Check it in first").
- **Trigger functions** (checkout/tools forcing and retired guard, the `app_sessions` manager guard). Nobody needs EXECUTE on these, because triggers fire without it.

**Function grants (must-fix 1, should-fix 7).** Postgres grants EXECUTE to PUBLIC by default, so the migration first runs:

```sql
alter default privileges in schema public revoke execute on functions from public;
```

Then, for **every** function above:

```sql
revoke execute on function … from public, anon, authenticated;
```

followed by exactly these grants:

| function | anon | authenticated | service_role |
|---|---|---|---|
| `sign_in_roster()` | yes | yes | yes |
| `is_manager()` | **no** | yes | yes |
| `my_acting_role()` | **no** | yes | yes |
| `yard_today()` | **no** | yes | yes |
| `crew_tools(text)` | **no** | yes | yes |
| `check_in_tool(uuid)` | **no** | yes | yes |
| `retire_tool(uuid)` | **no** | yes | yes |
| `create_first_manager(text)` | **no** | **no** | yes |
| `add_crew_person(text, uuid)` | **no** | **no** | yes |
| trigger functions | no | no | no (owner only) |

B's pgTAP suite asserts every cell of this table with `function_privs_are`, so a missing revoke fails CI.

### 2.3 Row rules (RLS) per role
- `anon` = not signed in.
- `crew` = signed in, with `is_manager()` false. This includes a manager in a crew-only session.
- `manager` = `is_manager()` true.

| table / object | anon | crew | manager |
|---|---|---|---|
| people select | none | own row only (`id = auth.uid()`) | all |
| people insert/update/delete | none | none | none (service_role via `create_first_manager` / `add_crew_person` only) |
| app_sessions (any) | none | none | none (service_role in `signIn` only) |
| tools select | none | `retired_at is null` | all, including retired |
| tools insert | none | none | `is_manager()`; columns `(code, name)` only; trigger forces the rest |
| tools update/delete | none | none | none (retire only via `retire_tool`) |
| checkouts select | none | own rows only (`person_id = auth.uid()`) | all |
| checkouts insert | none | columns `(tool_id, due_on)` only; policy `person_id = auth.uid()`, `checked_in_at is null`, `due_on >= yard_today()`; trigger forces the rest | same as crew (managers check out for themselves) |
| checkouts update/delete | none | none (check-in via `check_in_tool`) | none |
| `crew_tools()` | no EXECUTE | yes | yes |
| `sign_in_roster()` | yes | yes | yes |

`revoke all on all tables in schema public from anon;`. Grants to `authenticated` are given only where the policies above allow. `alter default privileges` also revokes table privileges from `anon`.

**Manager read views.** Each is `security_invoker = true`, and **each has `where public.is_manager()` in its body**, so a crew JWT gets zero rows, not just its own:
- `v_who_has_what`: open checkouts + tool + person + `days_late`
- `v_overdue`: `due_on < yard_today()`, oldest first
- `v_tool_history`: union of "added" (from tools), "checked out" and "checked in" events, with actor and timestamps
- `v_crew`: people with role labels
- `v_tools_admin`: all tools with status, holder and last moved

The views are granted to `authenticated` only.

### 2.4 Server-side manager block (story 12): three layers
1. **Database (backstop).** The RLS policies, the grants and the `is_manager()` filters above.
   - A crew JWT, including a manager's crew-only session, that hits PostgREST directly (`/rest/v1/checkouts`, `/rest/v1/v_who_has_what`, `/rest/v1/people`) gets only its own rows or none.
   - `insert into tools` and `retire_tool()` fail.
2. **Server components.** `lib/auth/require-manager.ts` exports `requireManager()`.
   - It reads the session server-side, including the acting role from `my_acting_role()`, and returns `{ok:true, session}` or `{ok:false}`.
   - **Every** manager `page.tsx` calls it *before* any data query, and renders `<NoAccess/>` (frame 13) on failure.
   - A layout guard alone is not enough, because Next.js renders layouts and pages in parallel and the page's fetch would still run. `app/(app)/manager/layout.tsx` also checks, as a second guard.
3. **Server actions.** `addTool`, `retireTool` and `addCrewMember` call `requireManager()` first, and return `{ok:false, code:'FORBIDDEN'}` on failure.

The client never decides access. The nav hides manager links for crew as a convenience only.

### 2.5 Sign-in and accounts
- **Mechanism.** There is no password, SSO or magic link in the UX. The `signIn(personId, role)` server action:
  1. Checks that the person exists, and that `role = 'manager'` is allowed only when `people.is_manager`. Otherwise it returns `NOT_A_MANAGER` ("Alex R. isn't a manager. Pick Crew member.").
  2. Generates a one-time login token server-side (`auth.admin.generateLink` type `magiclink`, never emailed) and immediately exchanges it with `verifyOtp` on the server client, so the session cookie is set.
  3. Reads the new session's `session_id` claim server-side and inserts one `app_sessions` row (`session_id`, `person_id`, `acting_role`) with the service-role client.

  If step 3 fails, the action signs the session out and returns `UNKNOWN`. A session with no row is crew anyway.

  The acting role is **not** stored in `app_metadata`, so two devices keep two independent roles.
- **Service role.** The service-role key exists only in server env and in `lib/supabase/admin.ts` (`import 'server-only'`). It is never `NEXT_PUBLIC_`, and it is checked to be absent from client bundles (§5).
- **Every person** is an `auth.users` row created by the server with a synthetic, non-deliverable address (`<uuid>@people.invalid`) and `email_confirm: true`. Auth users are created **only** by:
  - (a) `startFirstRun` (first run);
  - (b) `addCrewMember` (manager-only, Q3);
  - (c) the labeled `scripts/DEMO-ONLY-seed-people.ts`, demo DB only.

  **No accounts are ever created by migrations, by other app code, by CI or by verify against live.**
- **Empty app / first run (must-fix 4, Q3).**
  - If `sign_in_roster()` is empty, the sign-in screen shows "No one is set up yet. Type your name to start. You'll be the manager." (Input + Label + Button, not drawn in Paper).
  - The `startFirstRun(name)` server action:
    1. Pre-checks that the roster is empty. This is a fast fail only.
    2. Creates the auth user.
    3. Calls `create_first_manager`, which re-checks the empty roster **inside the locked transaction** and is the authoritative check.
    4. Signs that person in as manager.
  - If the roster is not empty, the first-run screen is never shown, and the action returns `ROSTER_NOT_EMPTY` ("Someone already set this up. Pick your name.").
- **Adding test crew (Q3).**
  - There is **no** public "New here? Add your name" path.
  - Johnny adds test crew himself on a manager-only page, `/manager/people/new` (name only, always crew). It is reached from the manager's avatar menu and is not part of the story 11 Crew list, which keeps no add, edit or remove controls.
  - The page is guarded by `requireManager()`.
  - Its `addCrewMember(name)` action calls `requireManager()`, creates the auth user, then calls `add_crew_person(name, session.personId)`.
- **Orphaned auth users (must-fix 4).**
  - Both create paths make the auth user before the `people` insert. If the RPC fails (`ROSTER_NOT_EMPTY`, `NAME_TAKEN`, a lost race or any error), the same server action immediately deletes **the auth user it just created in that request**, using `auth.admin.deleteUser`.
  - That user has no `people` row and was never signed in. This is the only delete in the app.
  - If the cleanup itself fails, the action logs the orphan's user id (not a secret) and returns `UNKNOWN`. An orphan cannot sign in, because `signIn` requires a `people` row.
- **Live starts empty (must-fix 3, Q2, should-fix 12).**
  - `t3-code-pilot-live` is a fresh project built only from `supabase/migrations`. It is never seeded and nothing is ever deleted from it.
  - The first sign-in on live is Johnny's, through first run, and he becomes manager. He then adds any test crew himself.
  - Demo people, demo tools and C's `VF-` tools exist only in `t3-code-pilot-demo`.

### 2.6 Demo seed (lane B, labeled step, demo project only)
- **The file.** `supabase/seed/DEMO-ONLY-seed.sql`, with a header banner `-- DEMO DATA ONLY — t3-code-pilot-demo — never run against any other project`.
  - It is **not** a migration, and it is not referenced by app code, CI or the live deploy.
  - Lane B runs it once, by hand, against demo only, after Johnny's DB tap.
  - All rows get `is_demo = true`. Dates are relative to `yard_today()`, so the overdue examples stay overdue.
- **People.** Alex R. (crew), Sam K. (crew), Jordan P. (manager + crew). Their auth users are created by the companion script `scripts/DEMO-ONLY-seed-people.ts`, which uses the admin API. The script refuses to run unless the target project ref matches the demo project.
- **Tools.** AG-02 Angle grinder, CD-07 Cordless drill, CS-11 Circular saw, HD-05 Hammer drill, HS-02 Hole saw kit (never checked out), ID-08 Impact driver, IW-12 Impact wrench, LL-03 Laser level, PT-04 Pipe threader, OM-01 Old multimeter (retired).
- **Open checkouts.** CD-07 Alex due −3d, HD-05 Sam due −2d, PT-04 Sam due +1d, LL-03 Jordan due +3d, ID-08 Sam due +4d. PT-04 also has the closed history from frame M05.
- **No unseed.** There is no unseed file and no `delete … where is_demo` step (Q2). The demo DB keeps its seed. Live never had it.

---

## 3. Scaffold (built once on `main` before lanes fork)

One PR, `scaffold`, reviewed and then merged by Johnny himself after his own-words yes in chat. Contents:

- **App skeleton.**
  - Next.js (App Router, TypeScript strict), pnpm, ESLint, Vitest, Playwright.
  - `package.json` scripts: `dev build lint typecheck test test:race verify db:types`.
  - **Every dependency any lane needs is installed here** (supabase-js, @supabase/ssr, date-fns + date-fns-tz, lucide-react, sonner, zod, cmdk, react-day-picker, server-only, playwright, vitest), so lanes never edit `package.json`.
- **Routes** (placeholder pages that say which lane owns them):
  - `/sign-in`
  - `/`, which redirects by session: crew → `/find`, manager → `/manager/who-has-what`
  - `/find`, `/my-tools`
  - `/manager/who-has-what`, `/manager/overdue`, `/manager/tools`, `/manager/tools/[id]/history`, `/manager/crew`, `/manager/people/new`
- **shadcn setup.** `components.json` plus generated `components/ui/*`: button, input, label, form, select, command, card, badge, calendar, popover, dialog, sheet, alert, sonner, skeleton, tabs, table, avatar, sidebar, separator.
- **Design tokens** from frame DS-01, in `styles/tokens.css`, mapped into shadcn CSS variables in `app/globals.css` (`@theme inline`):
  - Color: `--background #FFFFFF`, `--foreground #141414`, `--primary #FFC21A` / `--primary-foreground #141414`, `--secondary #141414` / `--secondary-foreground #FFFFFF`, `--muted #F0F0EE`, `--muted-foreground #4F4F4F`, `--accent #FFF3C9`, `--destructive #C1271C`, `--success #1D7238`, `--border #D4D4D0`, `--input #6E6E6A`, `--ring #0A58CA`.
  - Type (via `next/font`): Archivo (display: 3xl 48/48 Black 800, 2xl 34/36 800, xl 26/30 800), Atkinson Hyperlegible (UI: lg 20/26 Bold, base 17/24, sm 15/21, xs 13/18 Bold caps), IBM Plex Mono Bold for codes.
  - Spacing: 1=4, 2=8, 3=12, 4=16, 6=24, 8=32, `target`=48, `target-lg`=56 px. Radius: sm, md, lg, xl, full (values eyeballed from DS-01; confirm in Paper).
  - Access floor:
    - 48px minimum touch targets, and 56px for the main phone action.
    - A 3px blue ring with 3px offset on every control.
    - Every status Badge has an icon + a word.
    - Body text ≥17px, with nothing under 13px.
    - No sideways scroll.
    - Sheets and Toasts fade only under `prefers-reduced-motion`.
- **Shared brand components** (`components/brand/`):
  - `tool-tag.tsx` (yellow hang tag; grey when retired)
  - `status-badge.tsx` (Available, Checked out, With you, Overdue · N days, Due today, Due tomorrow, Retired, Out with X)
  - `empty-state.tsx`, `no-access.tsx` (frame 13), `offline-banner.tsx`, `demo-banner.tsx`
- **Shell** (`components/shell/`). It takes `session` as a prop. It includes:
  - a top bar with the logo, an initials avatar (whose menu holds sign-out and, for managers, "Add a test crew member") and the role pill;
  - a phone bottom nav: Find, My tools [badge count], and Manager for manager sessions;
  - a desktop sidebar (DS-02 Sidebar);
  - manager phone Tabs: Out now / Overdue / Tools / Crew.

  The role pill reads "Crew member" or "Manager" from `session.actingRole`. That value is per session, so a manager's crew-only session reads "Crew member" (story 12, Q1).
- **Supabase client.**
  - `lib/supabase/client.ts` (browser)
  - `lib/supabase/server.ts` (cookies)
  - `middleware.ts`: refreshes the session and redirects anon to `/sign-in`. It has **no role logic**.
- **Contracts** (`lib/contracts/*.ts`). These are the shared types every lane codes against:
  - `Session {personId, displayName, initials, actingRole}`
  - `ToolListItem`, `MyCheckout`
  - `CheckoutResult = {ok:true, checkout} | {ok:false, code:'ALREADY_CHECKED_OUT'|'ALREADY_YOURS'|'TOOL_RETIRED'|'BAD_DATE'|'NOT_SIGNED_IN'|'UNKNOWN'}`
  - `CheckinResult`, `SignInResult` (includes `NOT_A_MANAGER`, `ROSTER_NOT_EMPTY`), `ToolAdminResult`, `AddCrewResult` (includes `NAME_TAKEN`, `FORBIDDEN`)
- **Stubs that lanes replace.** Each is owned by exactly one lane after the fork:
  - `lib/auth/session.ts` (B)
  - `lib/auth/actions.ts` (B)
  - `lib/actions/checkout.ts` (D). The scaffold version does a plain insert of `(tool_id, due_on)` and maps **every** error to `UNKNOWN`.
  - `components/checkout/checkout-result-alert.tsx` (D). The scaffold version renders the generic "Checkout didn't save" alert.
- **`lib/dates.ts`**: yard-timezone today (`America/Denver`), `daysLate`, and formatters ("Wed Dec 2", "Mon Nov 30").
- **Environment banner.** A thin ink strip at the top of every page. It cannot be dismissed and sits above the shell in `app/layout.tsx`.
  - On demo/previews (`NEXT_PUBLIC_APP_ENV=demo`): "Demo data only. Test app, not a real tool crib."
  - On live (`live`): "Test app, not a real tool crib."
- **`.env.example`** (names only): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (server only, never `NEXT_PUBLIC_`), `YARD_TIMEZONE`, `NEXT_PUBLIC_APP_ENV`. `.gitignore` covers `.env*` (including `.env.local`) except the example. The repo is public.
- **`.github/pull_request_template.md`** with:
  - a story list, frames matched and the preview URL;
  - checkboxes for "no secrets", "no .env files", "additive DB only" and "owned files only";
  - a `/blast-radius` result.
- **Vercel.** The Vercel project is linked to the repo.
  - Preview env vars point at `t3-code-pilot-demo` (set in Vercel, not in git).
  - **Automatic production deploys from `main` stay off until Yes 2.** Johnny sets this in Vercel. Production env vars for `t3-code-pilot-live` are added by Johnny in the deploy step.

---

## 4. Lanes

- **All four lanes start together, right after the scaffold merges.** That includes Lane D's four racers (should-fix 2). Each lane forks from that same `main` commit.
- Each lane rebases on current `main` before its PR is marked ready.
- **A file belongs to exactly one lane.** If a lane needs a change in someone else's file, it writes the request in its PR body and does not touch the file.

### Lane A: crew screens, stories 1–6 + sign-in UI (Claude Code, reading Paper frames)
Branch `lane-a/crew`.

**Frames:** 03, 04, 05, 06, 07, 08, 09, 10, 11, 12, 14 (S1), 15 (S2), 16 (S3 left and middle), 17 (S4), 18 (S5), **19 (M01 manager sign-in desktop, part of the sign-in UI)**, plus 30 and 37 (a manager's own My tools uses the same components).

**Owns:**
- `app/(auth)/sign-in/**`: the sign-in page UI, including frame 19, the S1 loading, error and offline states, and the first-run variant (shown only while the roster is empty). It calls `signIn` and `startFirstRun` from B's `lib/auth/actions.ts`.
- `app/(app)/find/**` (`page.tsx`, `loading.tsx`, `error.tsx`)
- `app/(app)/my-tools/**`
- `components/crew/**`:
  - sign-in-form, tool-search, tool-list, tool-row
  - checkout-sheet (calendar with past days disabled; the button stays disabled until a date is picked)
  - cant-checkout-sheet (frame 10: the tool is already shown as out *before* tapping)
  - my-tool-card (overdue variant), checkin-dialog, the nothing-out empty state
- `lib/actions/checkin.ts` (calls `check_in_tool`; maps `NOT_YOURS`)
- `lib/queries/crew.ts` (`crew_tools()`, own open checkouts)
- `tests/crew/**`

**Interface with D.** `checkout-sheet.tsx` calls `checkoutTool()` from `lib/actions/checkout.ts`. On `ok:false`, it renders `<CheckoutResultAlert result=…/>` from `components/checkout/`. A does not branch on error codes itself.

### Lane B: database + sign-in + manager screens, stories 7–12 (Claude Code with subagents)
Branch `lane-b/data-auth`. The lead agent integrates and reviews. Subagents:
1. migrations, grants, RLS and pgTAP tests;
2. sign-in, sessions, first-run/add-crew actions and seed scripts;
3. **manager screens, stories 7–11** (settled, Q4).

**Owns:**
- `supabase/config.toml`
- `supabase/migrations/20261211*_lane_b_*.sql`: tables (including `app_sessions`), the race-guard index, triggers, functions, the grant table from §2.2, policies and views. Additive only.
- `supabase/tests/**` (pgTAP). It covers:
  - every row of the §2.3 table, as anon, crew, manager and a manager's crew-only session;
  - every cell of the §2.2 grant table;
  - checkout/tools column lockdown (backdated `checked_out_at`, `is_demo = true` and `checked_in_by` are rejected or overwritten);
  - `create_first_manager` raising `ROSTER_NOT_EMPTY` on a non-empty roster and under two concurrent first runs;
  - the retire-while-checkout-in-flight race (should-fix 10).
- `supabase/seed/DEMO-ONLY-seed.sql`, `scripts/DEMO-ONLY-seed-people.ts`
- `lib/supabase/admin.ts`, `lib/auth/**` (`session.ts`, `actions.ts` with `signIn` / `startFirstRun` / `addCrewMember` / `signOut`, `require-manager.ts`), `lib/db/types.ts` (generated)
- **Manager stories 7–11 (subagent 3):**
  - `app/(app)/manager/**`, including `/manager/people/new`
  - `components/manager/**`
  - `lib/queries/manager.ts`
  - `lib/actions/tools.ts`:
    - `addTool` **trims and uppercases the code before validating and saving** (should-fix 8), so "ag-2" becomes "AG-2". A taken code then shows P04's "already used by" message, not a format error.
    - `retireTool`
  - Frames 20–29 and 31–36. Frame 19 belongs to A.
- `tests/auth/**`, `tests/manager/**`

**Order inside B:**
1. Write the migrations and pgTAP tests, and pass them on a local throwaway Supabase.
2. Johnny's DB and sign-in tap (given, conditional on Revision 2). Before applying anything, B confirms that its migrations implement Revision 2's §2.
3. Apply the migrations to `t3-code-pilot-demo` only.
4. Run the labeled demo seed on demo only.
5. Build sign-in and the manager screens.

B never touches `t3-code-pilot-live`.

### Lane C: verification script, 12 checks (Grok Build cloud agent)
Branch `lane-c/verify`. **Owns only `verify/**`**: `verify/run.ts`, `verify/checks/01…12-*.ts`, `verify/lib/*.ts`, `verify/README.md`.

- It is run as `pnpm verify --base-url <preview-url>`. Credentials come from env vars at run time and are never committed.
- **It runs against demo previews only.** `verify/run.ts` refuses a base URL whose `NEXT_PUBLIC_APP_ENV` is `live`.
- It signs in through the real UI as seeded demo people.
- For the mutating checks, it creates its own throwaway tool (`VF-<4 random digits>`) in the demo DB, and retires it at the end, so the seed stays intact (should-fix 12).

| # | Check |
|---|---|
| 01 | At 390px width, sign in as Alex + Crew member → lands on `/find`, the role pill reads "Crew member", and `scrollWidth ≤ innerWidth`. A bad pick shows the "Pick your name" Alert, not a blank screen. |
| 02 | Typing "imp" shows only matching rows, each with code, name and status Badge. "zzzz" shows the "No tool matches" empty state. OM-01 is not listed. |
| 03 | The Check out button is disabled until a date is picked. Check out the VF tool → toast, and it appears in My tools with its due date. |
| 04 | My tools lists only Alex's tools. CD-07 shows an "Overdue" Badge. A person with nothing out sees the "Nothing checked out" empty state. |
| 05 | Check in the VF tool → it leaves My tools and shows Available on Find. Calling the check-in action as Sam on Alex's tool returns `NOT_YOURS`. |
| 06 | Two browser contexts (Alex, Sam) check out the same VF tool at once, 5 rounds: exactly one success per round. The loser sees "Someone just checked this out" or "Already checked out", and no holder name appears. |
| 07 | As Jordan (manager): who-has-what lists 5 open rows plus the VF row, overdue ones are Badged, and the "sam" filter shows only Sam's rows. |
| 08 | Overdue shows only rows past due with "N days late", and the sidebar badge count goes to the same list. |
| 09 | PT-04 history is in time order and includes the current checkout ("Out now") and "Added to tools". |
| 10 | Add tool succeeds and the tool shows Available. Lowercase input is saved uppercased. A taken code shows "already used by". Retiring a checked-out tool is blocked with "Check it in first". The retired tool is absent from crew Find and present for the manager, marked Retired. |
| 11 | The Crew list shows 3 people, with Jordan marked Manager + Crew member and no add, edit or remove controls. |
| 12 | See the four parts below. |

**Check 12 in detail:**
- **(a) Crew blocked.** Signed in as Alex:
  - Every `/manager/*` URL, including `/manager/people/new`, shows "This page is for managers".
  - The HTML/RSC payload contains no other person's name, no overdue rows and no add/retire/add-crew controls.
  - With Alex's session JWT, direct REST calls return only Alex's rows (`checkouts`, `people`) and 0 rows from every `v_*` view.
  - `insert tools`, `retire_tool`, any `app_sessions` access, and an insert of `checkouts` with `checked_out_at`/`is_demo`/`checked_in_by` all error.
- **(b) Manager in a crew-only session.** Jordan signed in as **Crew member** gets the same block as (a), at both the page and REST level, and the pill reads "Crew member". Jordan signed in as Manager sees the "Manager" pill.
- **(c) Anon.** With the anon key, RPCs to `crew_tools`, `check_in_tool`, `retire_tool`, `is_manager` and `create_first_manager` are denied.
- **(d) Client bundles.** The built client JS bundles contain neither the string `SUPABASE_SERVICE_ROLE_KEY` nor the key value. The check reports **pass/fail only and never prints the value** (should-fix 11).

### Lane D: the double-checkout race (4 racers, same brief)
**The brief, word for word for every racer:**

> "Two crew members tap Check out on the same available tool at the same moment. Exactly one checkout is saved. The other person sees story 6's message as drawn in frame 16 right ('Someone just checked this out. IW-12 went out a moment ago. It's not yours, and nothing was saved.'): the Badge on the sheet flips to Checked out and the button becomes 'Find another tool'. Never name the holder. If the same person double-taps, they get success, not 'someone else'. A retired tool gives a clear message. Use the user's session, never the service-role key. Keep the diff small."

**When it starts.**
- The racers launch **right after the scaffold merges, at the same time as lanes A, B and C** (should-fix 2).
- They work in 4 worktrees off that same post-scaffold `main` commit.
- They code against B's fixed contract: the index name `checkouts_one_open_per_tool`, the `TOOL_RETIRED` error, and inserts of `(tool_id, due_on)` only.

**Race box (should-fix 3).**
- **T0 is the moment the four D threads launch.** The orchestrator posts T0 in chat as a clock time in America/Denver.
- The box closes at **T0 + 2:00**. A racer with no PR open by then scores 0.
- The 2-day box and the $30 cap still govern above this.

**Rebase and judging.** Racers rebase onto `main` after B and A merge. A rebase after the box closes is allowed; new feature work is not. Judging (§6) happens on the rebased previews, once B's schema and A's checkout sheet are in place.

| Racer | Worktree | Branch |
|---|---|---|
| Claude Code | `../t3-code-pilot-race-claude` | `race/claude` |
| Codex | `../t3-code-pilot-race-codex` | `race/codex` |
| Grok Build 2.3 | `../t3-code-pilot-race-grok` | `race/grok` |
| Antigravity (free tier) | `../t3-code-pilot-race-antigravity` | `race/antigravity` |

**Racers may touch only:**
- `lib/actions/checkout.ts`. This replaces the scaffold stub:
  - Insert only `(tool_id, due_on)` with the user's session client.
  - Map `23505` on `checkouts_one_open_per_tool` to `ALREADY_CHECKED_OUT`, or to `ALREADY_YOURS` when the open row is the caller's.
  - Handle `TOOL_RETIRED` and `BAD_DATE`.
  - Call `revalidatePath('/find')` and `/my-tools`.
- `components/checkout/**`: `checkout-result-alert.tsx`, with the frame 16-right copy and states.
- `tests/race/**`: their own concurrency test, run by `pnpm test:race`.

**Same-person double-tap lookup (should-fix 6).** To tell `ALREADY_YOURS` from `ALREADY_CHECKED_OUT` after a `23505`, the action selects the open checkout for that `tool_id` **with the user's own session client**.
- RLS lets crew see only their own checkouts. So a row comes back only when the caller holds the tool, which means `ALREADY_YOURS`.
- No row means someone else holds it, which means `ALREADY_CHECKED_OUT`.

This never reveals the holder, and it needs no service role. Using the service role, or any admin client, scores 0 on correctness.

**Racers may not touch:**
- migrations, the seed, `package.json`;
- `components/crew/**`, `lib/auth/**`, `components/ui/**`, tokens;
- `verify/**`.

They may not apply anything to any database. The race guard is already B's unique index. If a racer believes a DB change is needed, they say so in the PR body.

Each racer opens a PR, which gets a Vercel preview. Only the winner, with any grafts (§6), merges. The other PRs are closed, not merged.

---

## 5. Merge order and gates

`scaffold` → **B** → **A** → **race winner (D)** → **C**

Each lane ends in **its own PR with a Vercel preview** (four race PRs, four previews).

**A PR is ready when:**
1. `typecheck`, `lint` and `test` pass (plus pgTAP for B and `test:race` for D), and the Vercel preview builds.
2. It is rebased on current `main`, with no edits outside its owned files. This is checked with `git diff --stat` against the ownership list.
3. **`/blast-radius` has run on the PR** (playbook step 7), and its result is in the PR body: files touched, the callers affected, and anything outside the lane's ownership. Anything outside ownership blocks the merge.
4. There are no secrets and no `.env*` files (other than `.env.example`) in the diff. B's migrations are additive only (no `drop`/`rename`/destructive `alter`/`delete`). The client bundle check passes (service-role key name and value absent; pass/fail only, never printed).
5. Johnny has done a hands-on test on the preview.

**Yes 1: merge (once per PR).** Johnny gives **his own-words yes in chat**, then **Johnny merges the PR himself**. A PR comment, a thumbs-up, a bot approval, an agent's "lgtm" or a relayed message does not count. Agents never merge.

**Read-only main check (after every Yes 1).** Playbook step 10. The orchestrator runs it on the new `main` and reports pass/fail in chat before the next merge. It changes nothing in any shared database.
- **Loads:** `main`'s Vercel deployment (demo env) loads `/sign-in` and the routes that are built so far, with no errors.
- **Works with an empty database:** `main` runs against a local throwaway Supabase built only from `supabase/migrations` (no seed). `/` goes to `/sign-in`, the first-run screen shows, and no page errors on empty tables.
- **No bot-made accounts:**
  - a code search confirms that auth users are created only on the three §2.5 paths;
  - the demo project's auth user count (read-only, count only) equals the 3 seeded demo people plus any test crew Johnny added himself.

**Yes 2: production deploy.** After C merges and `pnpm verify` passes against `main`'s demo deployment, the orchestrator asks for the deploy. Johnny gives **his own-words yes in chat** and **does the deploy himself**:
1. Create the fresh `t3-code-pilot-live` project (free tier).
2. Apply `supabase/migrations` only, with no seed.
3. Add the production env vars in Vercel (`NEXT_PUBLIC_APP_ENV=live`).
4. Promote `main` to production.

**Live verify (after Yes 2).** This is read-only for agents.
- The live URL loads with the "Test app" banner and no "Demo data" banner.
- `/sign-in` shows the first-run screen.
- Read-only counts show 0 `people`, 0 `tools`, 0 `checkouts`, 0 auth users, and no `is_demo` rows.
- The client bundle check passes.

Then Johnny does the first sign-in himself, becomes manager, and the pill reads "Manager". He adds a test crew member himself and confirms that this person is blocked from `/manager/*`. Agents never sign up, seed or create anything on live, and C's `pnpm verify` never runs against live.

---

## 6. Race rubric (Lane D)

**How racers are judged.** Each racer is scored by the same judge procedure on its own rebased preview. Previews are judged one at a time, because the demo DB is shared. Judging uses:
- (a) the racer's `test:race`;
- (b) C's check 06 script if it is ready, otherwise the same two-context Playwright race run 10 times by the orchestrator;
- (c) a manual two-phone attempt by Johnny;
- (d) a side-by-side screenshot against frame 16 right.

| Criterion | Weight | 0 | 1–2 | 3 | 4 | 5 |
|---|---|---|---|---|---|---|
| **Correct under double checkout** | 40% | two open checkouts possible, or service-role/admin client used | one wins but the loser sees the generic "didn't save" / UNKNOWN | right in the simple race; fails one of: same-person double-tap, retired tool, past date | all cases right; list not refreshed after a loss | all cases right in 10/10 runs, Find and My tools refresh, nothing leaks the holder |
| **Clear message** | 25% | no message or crash | wrong or technical text ("23505", "error") | right meaning, wrong copy or missing "nothing was saved" | frame copy, minor tone or format drift | exact frame copy, tool code filled in, clear next step ("Find another tool") |
| **Matches the Paper frame** | 20% | unstyled | wrong components or colors | right Alert, but Badge doesn't flip or the button is wrong | small spacing or type drift | indistinguishable from frame 16 right; focus ring, icon + word Badge, 56px button |
| **Small diff** | 15% | edits files outside the allowed list (disqualifies) | > 400 changed lines | 201–400 | 101–200 | ≤ 100 changed lines in allowed files (tests count at half) |

**Gate:** a correctness score below 4 cannot win.

**Tie-breaks:** fewer files touched, then the earliest PR ready.

**Graft step (playbook step 6, `/arena` style).** After scoring, the orchestrator grafts the best parts of the losing PRs into the winner's branch.
- Grafts are small improvements only, for example a sharper test case, a better copy detail or a cleaner error mapping.
- They stay inside the racers' allowed files and are re-checked against the rubric (correctness stays ≥ 4, and the diff-size score is recomputed).
- Each graft is listed in the winner's PR body with its source PR. Nothing outside the allowed files is grafted, and no losing PR is merged.

**Winner confirmation.** The orchestrator proposes a winner with the score sheet and the graft list, and **Johnny confirms the winner**. This confirmation is extra. The merge still needs its own Yes 1 in his own words in chat, and Johnny merges it himself.

---

## 7. Risks, settled questions, Johnny's taps

### Risks
1. **The name picker is not real authentication.** Anyone with the URL can pick a manager's name and get a manager session. On live, that includes Johnny's name. This is acceptable for a T1 test app with no real data, but it is the biggest gap if this app ever holds real data.
2. **The sign-in roster is visible before sign-in** (names and the manager label, per frames 03 and 04). Story 12's "no crew roster" applies to the manager view; the picker still shows names by design.
3. **Resolved (Q2).** Live is a separate, fresh project built from migrations only. It starts empty with no unseed or delete step. The remaining risk is that a person points live at the demo project by mistake. Mitigations: the env banner, the seed script's project-ref guard, `verify` refusing `live`, and the live verify's zero-count check.
4. **The shared demo DB across 4 race previews and the verify runs** means tests can interfere. Judge one preview at a time; C uses its own `VF-` tools.
5. **Next.js parallel layout/page rendering** can leak manager data if a page skips `requireManager()`. Mitigation: a guard in every page, the RLS backstop, and check 12 inspecting the RSC payload.
6. **Timezone.** "Overdue" near midnight is wrong unless every date math path goes through `yard_today()` / `lib/dates.ts` (America/Denver).
7. **Resolved (should-fix 1).** The acting role is per session in `app_sessions`, keyed by the JWT `session_id`, so two devices keep independent roles. The known limit is that switching roles needs a sign-out and a new sign-in.
8. **Antigravity on the free tier may hit rate limits** and finish late. The race box is T0 + 2:00, where T0 is when the D threads launch. A racer with no PR by then scores 0. The 2-day box and the $30 cap still govern.
9. **Paper gaps** that lanes fill with existing components: first-run sign-in, the sign-out control (avatar menu), the add-test-crew page, retired-tool history, and the manager phone Tools list rows.
10. **Spend.** Grok Build cloud usage is the most likely cost. At $20 spent, everything stops and is reported. $30 is a hard stop (§1).

### Settled questions (Johnny's decisions, final)
- **Q1.** If a manager picks "Crew member", that session is crew-only. Manager views are blocked by both the server (`requireManager()`) and the database (`is_manager()` requires acting role = manager in `app_sessions`), and the role pill reads "Crew member".
- **Q2.** Live is a separate, fresh Supabase project (`t3-code-pilot-live`) built only from migrations. There is no unseed and no delete step anywhere. Previews keep the demo seed in the demo DB only.
- **Q3.** There is no public "New here? Add your name" path. Johnny adds test crew himself through the manager-only `/manager/people/new`. The first-run screen works only while the roster is empty. The first sign-in becomes manager, enforced by `create_first_manager` inside its locked transaction.
- **Q4.** Stories 7–11 (manager screens) belong to Lane B, subagent 3. A keeps the crew screens and builds frame 19 as part of the sign-in UI.
- **Q5.** The yard timezone is `America/Denver`.

### What needs Johnny's tap (each in his own words in chat)
1. **Database and sign-in plan tap.** Given, on the condition that Revision 2 is folded in (done here). Lane B applies migrations to `t3-code-pilot-demo` and runs the demo seed only after confirming that its migrations match Revision 2's §2.
2. **Hands-on test** on each PR's Vercel preview: scaffold, B, A, each race preview, C.
3. **Race winner confirmation** from the §6 score sheet and graft list. This is an extra tap, not a merge yes.
4. **Yes 1: merge,** once per PR (scaffold, B, A, race winner, C). Johnny merges each one himself, and the read-only main check follows each merge.
5. **Yes 2: production deploy.** Johnny creates the live project, applies the migrations and deploys himself. The live verify follows.
6. **Spend.** Any spend beyond the $30 cap, or any paid upgrade, and the go-ahead after the $20 stop-and-report.
