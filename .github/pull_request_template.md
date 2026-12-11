## Lane and stories

- Lane: <!-- scaffold / A / B / C / D (racer name) -->
- Stories: <!-- e.g. 2, 3, 6 -->
- Paper frames matched: <!-- e.g. 05, 06, 16 right -->
- Preview URL: <!-- Vercel preview link -->

## What changed

<!-- Short summary. Requests for changes to files another lane owns go here, not in the diff. -->

## Checks

- [ ] No secrets (keys, tokens, passwords, env values) in code, docs, PR body or logs
- [ ] No `.env*` files in the diff other than `.env.example`
- [ ] Additive DB only (no `drop`, rename, destructive `alter`, or `delete`)
- [ ] Owned files only (`git diff --stat` matches this lane's list in LANES.md)
- [ ] `pnpm typecheck`, `pnpm lint`, `pnpm test` pass (plus pgTAP for B, `pnpm test:race` for D)
- [ ] Rebased on current `main`
- [ ] Client bundle check passes (service-role key name and value absent; pass/fail only)

## /blast-radius result

<!-- Paste the result: files touched, callers affected, anything outside this lane's ownership (blocks merge). -->

## Merge

Johnny merges this PR himself after his own-words yes in chat. Agents never merge.
