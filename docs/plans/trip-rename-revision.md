# Plan: rename trips and reject stale saves (#214)

## Order
1. Server: `validation/trips.ts` (`validateTripRename`, `validateTripReplace`, private `validateRevision`), with a table test.
2. Server: `revision` on the model, `revisionFilter`, `updateTrip` takes `revision` and adds 1, `renameTrip`, 412 from `whyUpdateRefused`, `GET` returns `revision`.
3. Server: `PATCH /api/trips/:tripId` behind `tripWrites`; PUT answers `{ tripId, revision }`.
4. Server integration tests: happy path, status table, two PATCHes on one revision.
5. Client: `TripsApi.renameTrip`, `updateTrip` returns the revision and sends it, `useRenameTrip`.
6. Client: the draft keeps the revision it started from; the Edit trip sheet gets a Name field and the Undo note.
7. `docs/Trailblzrs-Api-Design.md` trip rows; screenshots under `docs/screenshots/214/`.

## Notes
- `revisionFilter(0)` matches `{ $in: [0, null] }`, so older trips need no migration.
- An empty name clears the name, as create does today.
- The plan file is deleted in the PR that finishes it.
