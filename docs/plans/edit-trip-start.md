# Edit trip pre-fills its start and end (#15)

## Draft

`TripDraftProvider` keeps the edited trip's route settings: start and end place IDs, round trip and daily drive limit.
`startEditing` sets them from the stored route, and only `stopEditing` and `resetDraft` clear them.
A park change still discards the planned route, but not these settings.

## Place lookup

`useSavedPlace(placeId, knownPlaces)` in `client/src/queries/plan.ts` is a query keyed by place ID.
It takes its initial data from the planned route's places, so a loaded live route costs no request.
Otherwise it calls `PlanApi.resolvePlace` without a session token, which the server accepts.

## Plan page

`Plan.tsx` seeds the trip type and drive limit from the planned route, else the edited trip's settings.
Start and end show the resolved saved place until the user picks another.
The start picker remounts once the saved place resolves, since it reads its text on mount.

## Tests

- `Plan.integration.tsx`: an edited one-way trip shows One-way, its start and end; a round trip resolves its start by place ID.
- `TripDraft.test.tsx`: the settings survive a park change and clear on `stopEditing`.
- Saving without replanning sends the same start and end place IDs.
