# Verify

Twelve checks for a **demo** preview of Tool Checkout. Run them with:

```bash
pnpm verify --base-url https://your-preview.example
```

`pnpm verify --help` prints usage and exits. The script refuses a base URL whose app banner reports `NEXT_PUBLIC_APP_ENV=live` (`data-env="live"`). It does not run against live.

Credentials are read from the environment at run time. Do not commit them.

| Name | Used for |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | REST and the session-cookie name |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `apikey` and anon RPC calls |
| `SUPABASE_SERVICE_ROLE_KEY` | Scanning built client JS for this value. It is never printed and never sent. |

Playwright (already a dev dependency) drives the UI. The mutating checks add one throwaway tool, `VF-` plus four digits, through the manager Add tool dialog, and retire it at the end.

Sign-in is the real name-and-role screen. There are no passwords. The seeded people are Alex R. (crew), Sam K. (crew), and Jordan P. (manager and crew).

## Checks

1. At 390px, sign in as Alex + Crew member, land on `/find`, the role pill reads "Crew member", and `scrollWidth` is at most `innerWidth`. Signing in with no name shows the "Pick your name" alert.
2. "imp" lists only matching rows, each with a code, a name, and a status badge. "zzzz" shows "No tool matches". OM-01 is not listed.
3. Check out stays disabled until a return date is picked. Checking out the VF tool toasts and shows it on My tools with that due date.
4. My tools lists only Alex's tools. CD-07 has an Overdue badge.
5. Checking the VF tool in removes it from My tools and shows Available on Find. Sam's `check_in_tool` call on Alex's CD-07 returns `NOT_YOURS`.
6. Alex and Sam check out the same VF tool at the same time, five rounds. Each round has one success. The loser sees "Someone just checked this out" or "Already checked out", and the sheet does not name a holder.
7. Jordan as manager: who-has-what lists the five seeded open rows plus the VF row, overdue rows are badged, and the "sam" filter is only Sam.
8. Overdue lists only past-due rows with "N days late". The sidebar badge count matches the list.
9. PT-04 history is newest-first and includes "Out now" and "Added to tools".
10. The VF tool was added from a lowercase code, saved uppercase, and shown Available. A taken code shows "already used by". Retiring it while it is out shows "Check it in first". After check-in it is retired: absent from crew Find, still on the manager list as Retired.
11. The crew list shows Alex R., Sam K., and Jordan P. Jordan is marked Manager + Crew member. The list has no add, edit, or remove control.
12. Alex, and Jordan signed in as Crew member, see "This page is for managers" on every manager URL, including `/manager/people/new`. The HTML/RSC payload has no other person's name, no "days late" rows, and no add/retire/add-crew controls. Their session JWTs read only their own `people` and `checkouts` rows and zero rows from each `v_*` view. Inserting a tool, `retire_tool`, any `app_sessions` access, and a checkouts insert that sets `checked_out_at`, `is_demo`, or `checked_in_by` all error. Jordan as Manager has the "Manager" pill. With the anon key, `crew_tools`, `check_in_tool`, `retire_tool`, `is_manager`, and `create_first_manager` are denied. Built client JS contains neither `SUPABASE_SERVICE_ROLE_KEY` nor the key value. That result is pass/fail only.

Every check prints `PASS` or `FAIL`. The process exits non-zero if any check fails.

## What a seeded demo cannot show

Check 4's "Nothing checked out" state is implemented (`emptyMyToolsOk`) and runs when My tools has no cards. The demo seed gives Alex, Sam, and Jordan each an open checkout. Producing an empty list would check in a seeded tool (a past due date cannot be restored: an authenticated insert forces `checked_out_at` to now and `due_on` on or after yard today) or add a fourth person (the crew list would no longer be 3, and people cannot be removed). The script does not do either.

Check 5 calls `check_in_tool` with Sam's session JWT. That is the call `checkinTool` makes, and `NOT_YOURS` is the code the action returns. The Next.js server-action id is build-specific, so the script does not POST that action by id.

## Helper tests

Unit tests cover the helpers only. They do not open a preview or a database.

```bash
pnpm exec vitest run --config verify/vitest.config.mts
```
