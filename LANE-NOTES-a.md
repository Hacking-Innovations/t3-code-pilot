# Lane A notes — crew screens (stories 1–6) + sign-in UI

Branch `lane-a`, forked from `scaffold` (ddd98ed). Only Lane A files are touched.

## Requests for other lanes (not edited by Lane A)

### Scaffold — `app/(app)/layout.tsx`
Wire the My tools nav count (frames 05, 09, 37 show a red badge on "My tools").
`AppShell` already takes `counts`. Suggested change:

```tsx
import { getMyCheckouts } from "@/lib/queries/crew";
// …
const mine = await getMyCheckouts(session.personId);
return <AppShell session={session} counts={{ myTools: mine.ok ? mine.data.length : undefined /*, overdue from B */ }}>{children}</AppShell>;
```

### Lane B — database / auth
- `crew_tools(q text default '')` must return `id, code, name, status` with
  `status ∈ {available, checked_out, with_you}` and no holder (A calls it with `{ q: '' }`
  and filters on the client so search is instant and the list still shows offline).
  Any other status is read as `checked_out`, never `available`.
- `sign_in_roster()` must return `id, display_name, initials, is_manager` and be callable by `anon`
  (the sign-in page calls it before anyone is signed in).
- `check_in_tool(p_tool_id uuid)` must raise an exception whose message (or details/hint)
  contains `NOT_YOURS` when the open checkout isn't the caller's. A maps that text to `NOT_YOURS`.
  It should return the closed `checkouts` row.
- My tools reads `checkouts` with an embedded `tools(code, name)` select, filtered by
  `person_id = session.personId` and `checked_in_at is null`. That needs the FK
  `checkouts.tool_id → tools.id` (planned) and crew `select` on tools (`retired_at is null`).
- `signIn` / `startFirstRun` must return `{ ok:true, session }` and set the cookie; the sign-in form
  then routes to `/find` (crew) or `/manager/who-has-what` (manager) by `session.actingRole`.
  `startFirstRun` returning `ROSTER_NOT_EMPTY` makes the page refresh into the name picker.
- `getSession()` must fill `displayName` (My tools desktop shows "Tools checked out to Jordan P.").

### Lane D — checkout race
- `checkout-sheet.tsx` calls `checkoutTool(toolId, dueOn)` and on `ok:false` renders
  `<CheckoutResultAlert result={failure} toolCode={tool.code} />` above the calendar. A never
  branches on the error code.
- After any `ok:false`, the sheet calls `router.refresh()`. If the refreshed `crew_tools()` status of
  that tool is no longer `available`, the sheet hides the calendar, the Badge flips to the new status
  and the button becomes **"Find another tool"** (frame 16 right). This is driven by the tool's status,
  not by the error code. If the tool is still available, the button reads **"Try again"** (frame 16 middle).
- On success the sheet shows the toast "IW-12 is checked out to you / Due back Wed Dec 2.", closes,
  and navigates to `/my-tools` with a refresh, so D's `revalidatePath` is a nice-to-have, not required.

## Deviations from PLAN.md / frames (one line each)
- Branch is `lane-a` (HI Lead instruction), not `lane-a/crew` as in PLAN.md §4.
- Lane A also added helper files inside its own folders: `components/crew/logic.ts` (pure helpers),
  `app/(auth)/sign-in/roster.ts` (calls `sign_in_roster()`), `app/(auth)/sign-in/sign-in-screen.tsx`,
  plus `app/(auth)/sign-in/loading.tsx`.
- The calendar shows a full month ("December 2026") instead of the drawn two-week "Nov – Dec" strip.
- Tools that are with you (`with_you`) link to My tools instead of opening a sheet (no frame for that tap).
- The "Due Dec 2" Badge is rendered in `components/crew/due-badge.tsx` with the Checked out style,
  because the scaffold `StatusBadge` has no "Due <date>" kind.
- First run (not drawn) uses an info Alert + Input + Label + Button: "Start as manager".
- The sign-in roster load failure shows a "Names didn't load" Alert with Try again (not drawn).
- Select check marks sit on the right (scaffold `components/ui/select.tsx`), frames draw them on the left.

## Not verified
- Nothing was run against a database (no local Supabase in this lane, per instructions).
  The data paths are covered by unit tests with a mocked Supabase client only.
