# Parks map fills a phone's width (#63)

## Change

- `client/src/components/ParksMap.tsx`: `MapCanvas` gets `isFractionalZoomEnabled`, as `TripMap.tsx` does since #47. Raster maps fit at whole zoom levels by default, so a 390 px phone drops from zoom 2.88 to 2.
- Clusters keep using the rounded camera zoom, and the zoom cap of 9 still applies.

## Tests

- `client/__tests__/ParksMap.integration.tsx`: the mocked `Map` receives `isFractionalZoomEnabled`. The mock's prop type gains that one field, and nothing else in the mock changes.

## Screenshots

Before on `origin/main` and after on the branch, `/map` with no filter at 390 and 1280 px, under `docs/screenshots/63/`. The lead session arranges port 5173 with the maps key.
