# Nearest to me sort (#400)

## Design

- The server sorts by haversine distance in the parks aggregation, so every page continues one order. Parks without coordinates come last.
- `GET /api/parks?sort=nearest&lat=..&lon=..` takes coordinates rounded to two decimals. The server rounds again. Each park comes back with `distanceMiles`.
- The client asks the browser for the location only when the visitor picks the sort. The location lives in React state and is never stored, put in the page URL, or logged.
- The page URL carries `sort=nearest` only after a fix succeeded. A denied or failed fix keeps the current sort and shows a notice.
- A page that loads with `sort=nearest` and no location in memory lists by name until the visitor picks the sort again.
- `/api/parks` is not cached by the service worker, so the coordinates stay out of Cache Storage.

## Steps

1. Server validation and the aggregation, test first.
2. Client API param, location hook, sort control, notice, row distance, test first.
3. Screenshots and the PR.
