# Show the tab bar on Home when no parks are picked (#14)

## Goal

Below 1024 px, the tab bar hides only where a bottom action replaces it.

## Steps

1. In `client/__tests__/TabBar.test.tsx`, render `TabBar` inside a `TripDraftProvider`. Add failing cases: Explore (`/`, `/parks`) shows the bar with 0 picks and hides it with 1 pick.
2. In `client/src/components/TabBar.tsx`, split the route rule: `/plan` and `/trips/:tripId` always dock an action; Explore docks the trip tray only when `useTripDraft().parkSelections` is not empty.
3. Run lint, client tests and typecheck.
4. Capture before (origin/main) and after (branch) screenshots of Home at 390 and 1280 px into `docs/screenshots/14/`.
