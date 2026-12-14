# Plan: delete and restore trips in the client (#190)

## Order
1. `lib/httpStatusOf.ts` and its test; `isServerError`, `isUnauthorized`, `PlanApi`, `SignIn`, `Itinerary` read status through it.
2. `lib/evictOfflineTrip.ts` and its test.
3. `TripsApi.deleteTrip` and `restoreTrip`; widen the HTTP `Pick`.
4. `queries/trips.ts`: `tripKeys`, `useDeleteTrip`, `useRestoreTrip`.
5. Routes: `/trips` and `/trips/:tripId`; `TripList` moves to `pages/`; `pages/Trips.tsx` goes.
6. Itinerary: Edit trip sheet, delete, 404 and 410 reads.
7. TripList: Undo bar.
8. Screenshots under `docs/screenshots/190/`.

## Notes
- `resetDraft` already exists in `TripDraftContext`, so that file stays unchanged.
- Delete navigates to `/trips` with the trip name in navigation state; the Undo bar reads it from there and clears it with a replace navigation.
- The plan file is deleted in the last commit.
