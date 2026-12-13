# Map peek card names every state (#76)

## Change

- `client/src/lib/statesOf.ts`: `statesOf` moves here from `ParksList.tsx`. It joins `states` with ", " and falls back to the address `state`.
- `client/src/components/ParksList.tsx` imports it.
- `client/src/components/ParksMap.tsx`: the peek card shows `statesOf(openPark)` instead of `openPark.state`.

## Tests

- `client/__tests__/statesOf.test.ts`: a multi-state park, and the fallback to `state` when `states` is missing or empty.
- `client/__tests__/ParksMap.integration.tsx`: opening Butterfield Overland's pin shows "MO, AR, OK, TX, NM, AZ, CA".

## Screenshots

Before on `origin/main` and after on the branch, `/map?state=CA` with Butterfield Overland's card open, at 390 and 1280 px, under `docs/screenshots/76/`.
