# Edit guard and empty-tray prompt (#260)

## Rule for "unsaved"

`draftWouldBeLost(draft, trip)` is true when the draft holds picks and is not the unchanged edit of `trip`.

- No picks: false, whatever `editing` says.
- Picks, not editing: true.
- Picks, editing another trip: true.
- Picks, editing this trip, same parks and dates as the saved trip: false.
- Picks, editing this trip, parks or dates changed: true.

## Steps

1. Test first: a truth table in `client/__tests__/TripDraft.test.tsx`.
2. Test first: guard prompt and empty-tray delete in `client/__tests__/Trips.integration.tsx`.
3. `TripDraftContext` exports `draftWouldBeLost` and exposes `wouldLoseDraftTo(trip)`.
4. `Itinerary` asks "Replace your N picks?" in a sheet before `startEditing`.
5. `TripTray` shows "No parks left. Delete this trip?" in edit mode at 0 picks; `Explore` wires `useDeleteTrip`.
6. Delete this plan in the last code commit.
