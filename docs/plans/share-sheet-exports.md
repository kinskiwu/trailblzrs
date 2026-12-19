# Share sheet exports (#445)

The owner approved the exports audit: keep Share link, Add to calendar and the per-drive map links, and remove the rest.

## Order

This PR starts after the Trips build merges its PRs that touch `client/src/pages/Itinerary.tsx`, rebased on the latest `main`.

## Tests first

- `client/__tests__/ExportMenu.test.tsx` expects the sheet to list exactly "Share link", then "Add to calendar", with no links.
- `client/__tests__/Trips.integration.tsx` expects the same sheet on a saved trip with a route.

## Change

- `client/src/components/ExportMenu.tsx` drops the GPX row, the whole-trip Google Maps links and the `stops` prop.
- `client/src/pages/Itinerary.tsx` drops the `stops` prop and the `toExportStops` import.
- `client/src/lib/exportTrip.ts` keeps `exportFileName`. `directionsUrl` moves to `client/src/lib/stopLinks.ts`, its only caller.
- Everything else in `exportTrip.ts` goes: `ExportStop`, `toExportStops`, `toGpx`, `escapeXml`, `waypoint`, `buildGoogleMapsUrls`, `routeGoogleMapsUrls`, `linksFrom` and `MAX_WAYPOINTS`.
- `client/src/components/landing/RouteStops.tsx` says "Offline reading, sharing and calendar export."
- `slugify` and `ics` stay, because the calendar file uses both.

## Tests removed

- In `exportTrip.test.ts`: the `toGpx`, `toExportStops`, `buildGoogleMapsUrls` and `routeGoogleMapsUrls` blocks. The `exportFileName` cases switch to `.ics`.
- In `ExportMenu.test.tsx`: the GPX and Google Maps tests.
- In `Trips.integration.tsx`: the three GPX tests.
- The `directionsUrl` format check moves to `stopLinks.test.ts`.

## Docs

- Delete `docs/decisions/2026-12-06-gpx-stops-only.md`.
- `README.md` line 18 still says "export to GPX". The paused README refresh changes it.
- `CHANGELOG.md` keeps its 1.1.0 entry, because it records that release.

## Screenshots

Before on `origin/main` and after on the branch, at 390 and 1280 px, light and dark, under `docs/screenshots/445/`. They show the open Share sheet.
