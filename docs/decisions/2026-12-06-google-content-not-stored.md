# Decision: trips store Google place IDs only, and the route is rebuilt on open

Date: 2026-12-06. Decided by: repo owner.

Google's terms allow caching place IDs. They bar storing its routes, labels and addresses, and allow coordinates for 30 consecutive days only. The owner approved the recommendations in `docs/superpowers/plans/2026-12-06-google-maps-migration.md` with the words "Approve as recommended".

- **What a trip stores:** `startPlaceId`, `endPlaceId`, `roundTrip`, `maxDriveHours`, and `days` as `{ date, parkIds }`. It never stores Google coordinates, labels, route geometry, `driveMinutes`, `distanceMiles` or `longDrive`.
- **S4, Google's visit order and dates in a trip:** accepted. The visit order and dates Google's optimization produces are stored as `days`.
- **Opening a trip:** `GET /api/trips/:tripId/route` rebuilds the route from the stored place IDs and visit order. The server never caches or stores the answer, and the service worker never caches it.
- **Search cache:** `GeocodingService` keeps no cache, because its entries held place names and addresses.
- **Offline:** a saved trip opens from its cached copy with the park list. The map and drive times need a connection.

The design is the "What a trip stores" section of `docs/superpowers/specs/2026-12-06-finish-trailblzrs-design.md`.
