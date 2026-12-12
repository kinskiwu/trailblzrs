# Plan: route parks by Google place (#7)

1. Add failing tests:
   - `GeocodingService.findPlaceId` posts an IDs-only Text Search biased to the park, and returns the first place ID or none.
   - `POST /api/plan` routes a park by its place ID, and by its coordinates when the lookup finds none or fails.
   - `TripRouteService` routes saved parks the same way.
2. Add `findPlaceId` to `GeocodingService`.
3. Add `parkWaypoint` in `server/src/services/parkWaypoints.ts`, shared by `planTrip` and `TripRouteService`.
4. Pass `geocodingService` to `PlanController` in `buildRouters.ts`.
5. In the running app, plan round trips from Las Vegas to Zion and to Death Valley.
