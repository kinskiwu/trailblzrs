# Make the AuthGate tests pass in any order (#334)

## Cause

`stubCacheStorage` in `client/__tests__/AuthGate.integration.tsx` defines `globalThis.caches` and never removes it.
The test "signing in goes on after the timeout when clearing the caches never settles" leaves a `delete` that never settles.
A later sign-in then waits the 3-second timeout in `client/src/lib/clearOfflineCachesQuietly.ts`, past `findBy`'s 1-second limit.

## Steps

1. Confirm `--randomize --seed=30428750` fails on `main`.
2. Remove `globalThis.caches` in the file's `afterEach`.
3. Run that seed again, then 20 randomized runs, lint, typecheck and the client tests.
