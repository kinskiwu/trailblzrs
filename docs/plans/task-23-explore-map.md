# Task 23: explore map with park pins (#116)

1. Test first: in `client/__tests__/Parks.integration.tsx`, render `/map` with `ParksMap` mocked. Assert it gets the current parks and selected ids in pick order, that its toggle adds and removes through the trip draft, and that the List control returns to `/`.
2. `Parks` takes a `view` prop (`list` or `map`). `App` routes `/map` to `<Parks view='map' />`.
3. `ParksViewToggle`: List / Map links that keep the URL search params.
4. `ParksMapView`: loads the current page with `useParksPage`, lazy-loads `ParksMap` behind `MapLoadBoundary`, renders `Pagination`.
5. `ParksMap`: pins, pick order, bottom card, "Not on the map" list. It reuses `MAP_STYLE` from `TripMap`.
6. Move `MapLoadBoundary` out of `TripRouteMap` into its own file so both maps share it.
7. Verify: root lint, then typecheck, test and build in `client/`. Check pins and the card at 390 px.
