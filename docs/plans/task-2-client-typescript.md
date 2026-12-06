# Task 2: convert the client to TypeScript

Source: Task 2 in `docs/superpowers/plans/2026-12-06-finish-trailblzrs.md`. No behaviour change.

## Steps

1. Gate-only PR A: the client CI job runs `.integration.` tests in `.js`, `.jsx`, `.ts` and `.tsx`, so it keeps running through the rename. Merge first.
2. Code PR B: dependencies, `tsconfig.json`, `types.ts` mirroring Task 1's Interfaces block plus `Park`, `vite-env.d.ts`, renames, typed contexts, `typecheck` script, Jest and Babel config, `index.html`, ESLint client block, root lint glob.
3. Gate-only PR C, after B merges: add `npm run typecheck` to the client CI job, combined with Task 1's step if its PR is open.

## Checks

- `cd client && npm run typecheck && npm test && npm run build` pass; 5 `Parks.integration` tests pass unchanged apart from extensions.
- `npm run lint` at the repo root reports no errors.
- No `localStorage`, `sessionStorage` or IndexedDB in `client/src`.

## Decisions

- `typescript-eslint` goes in the root `devDependencies` too, because `eslint.config.js` lives at the root and imports it.
- The root `lint` glob widens to `ts` and `tsx`.
