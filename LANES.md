# Lanes — who owns which files

Source of truth: PLAN.md §4 (Revision 2). A file belongs to exactly one lane.
If you need a change in a file you don't own, ask for it in your PR body; do not edit it.
`package.json`, `pnpm-lock.yaml` and everything marked **Scaffold** are frozen after the scaffold merges.

| Folder / file | Owner |
|---|---|
| `app/layout.tsx`, `app/page.tsx`, `app/globals.css`, `app/(app)/layout.tsx` | Scaffold |
| `styles/tokens.css`, `components/ui/**`, `components/brand/**`, `components/shell/**`, `components/scaffold/**` | Scaffold |
| `lib/contracts/**`, `lib/dates.ts`, `lib/utils.ts`, `lib/supabase/client.ts`, `lib/supabase/server.ts`, `lib/supabase/config.ts`, `lib/supabase/proxy.ts`, `proxy.ts`, `hooks/**` | Scaffold |
| `package.json`, lockfile, `next.config.ts`, `tsconfig.json`, `eslint.config.mjs`, `vitest*.mts`, `playwright.config.ts`, `components.json`, `.env.example`, `.github/**`, `tests/scaffold/**` | Scaffold |
| `app/(auth)/sign-in/**` (incl. frame 19 + first-run variant) | **A** |
| `app/(app)/find/**`, `app/(app)/my-tools/**` | **A** |
| `components/crew/**` | **A** |
| `lib/actions/checkin.ts`, `lib/queries/crew.ts` | **A** |
| `tests/crew/**` | **A** |
| `supabase/config.toml`, `supabase/migrations/20261211*_lane_b_*.sql`, `supabase/tests/**`, `supabase/seed/DEMO-ONLY-seed.sql` | **B** |
| `scripts/DEMO-ONLY-seed-people.ts` | **B** |
| `lib/supabase/admin.ts` (server-only, service role), `lib/auth/**` (`session.ts`, `actions.ts`, `require-manager.ts` — scaffold stubs), `lib/db/types.ts` | **B** |
| `app/(app)/manager/**` (incl. `/manager/people/new`), `components/manager/**`, `lib/queries/manager.ts`, `lib/actions/tools.ts` | **B** (subagent 3) |
| `tests/auth/**`, `tests/manager/**` | **B** |
| `verify/**` | **C** |
| `lib/actions/checkout.ts` (scaffold stub), `components/checkout/**` (scaffold stub), `tests/race/**` | **D** (race winner) |

## Scaffold stubs that lanes replace

| Stub | Owner | Scaffold behavior |
|---|---|---|
| `lib/auth/session.ts` | B | Signed-in Supabase user → crew placeholder session; else null |
| `lib/auth/actions.ts` | B | `signIn` / `startFirstRun` / `addCrewMember` return `UNKNOWN`; `signOut` works |
| `lib/auth/require-manager.ts` | B | `ok` only when `session.actingRole === 'manager'` |
| `lib/actions/checkout.ts` | D | Plain insert of `(tool_id, due_on)`; every error → `UNKNOWN` |
| `components/checkout/checkout-result-alert.tsx` | D | Generic "Checkout didn't save" alert |

## Notes for lanes

- Next.js 16: `middleware.ts` is now `proxy.ts` (same job: session refresh + anon → `/sign-in`, no role logic).
- Shell nav counts (`My tools`, `Overdue`) are optional `AppShell` props. To wire them, ask in your PR body for the scaffold-owned `app/(app)/layout.tsx` change.
- Tests: `pnpm test` runs `tests/**/*.test.ts(x)` except `tests/race`; `pnpm test:race` runs `tests/race/**/*.test.ts`; Playwright specs are `tests/**/*.spec.ts` (`pnpm test:e2e`).
- Package manager: pnpm 9 (`npx pnpm@9 ...` if pnpm is not installed).
