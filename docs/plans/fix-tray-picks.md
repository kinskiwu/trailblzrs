# Picked parks list in the trip tray (#57)

The spec and plan describe no picks list, so this builds the smallest version.

## Steps

1. Write failing tests in `client/__tests__/TripTray.test.tsx`. They render `TripTray` inside `TripDraftProvider` and cover opening the list, removing a park and closing it with Escape or a backdrop tap.
2. Make the picked count a button in `client/src/components/TripTray.tsx`. It opens a new `PickedParksSheet` component.
3. `PickedParksSheet` reuses `Sheet` for Escape, backdrop tap and focus return. It lists the picks in draft order, numbered like the map pins. Each row's "Remove <name>" button calls `removeParkSelection` from `useTripDraft()`.
4. Take before and after screenshots at 390 and 1280 px under `docs/screenshots/57/`.
