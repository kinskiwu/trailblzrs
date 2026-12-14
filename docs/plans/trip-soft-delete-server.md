# Plan: trip soft delete and restore, server (#173)

Test first at each step.

## Steps
1. Tests: `tripLifecycle` unit table, `purgeDeletedTrips` unit test, integration happy path and status table in `server/__tests__/trips.integration.ts`.
2. `server/src/services/tripLifecycle.ts`: `TRIP_RETENTION_MS`, pure `lifecycleOf`.
3. `tripModel.ts`: `deletedAt` with TTL index from `TRIP_RETENTION_MS / 1000`.
4. `TripsService`: constructor adds `now`; `deleteTrip`, `restoreTrip`; `deletedAt: null` in the `updateTrip` and `listTrips` filters; `whyUpdateRefused` and `getTripById` use `lifecycleOf`. `buildRouters` passes `now`.
5. `TripsController` and `createTripsRouter`: `DELETE /:tripId` 204, `POST /:tripId/restore` 200, both behind `limits.tripWrites`.
6. `server/src/commands/purgeDeletedTrips.ts` and `server/scripts/purgeDeletedTrips.ts` (reuses `runUserCommand`; no `package.json` change).
7. `docs/Trailblzrs-Api-Design.md`: the trips section, the trip-writes row of the 429 table, and 410 and 412 rows in the status-code table.
8. Delete this plan in the last commit.
