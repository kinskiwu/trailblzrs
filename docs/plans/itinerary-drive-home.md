# Itinerary departure, drive home and alerts (#58)

## Date rule

Plan Task 10 gives each park its planned date from `startDate`, the Leave on date. Task 11 has "Use this plan" copy those dates into the selections. The itinerary keeps that rule and names the departure date on the first drive.

## Steps

1. Server: `describeLeg` in `server/src/services/dayPlanner.ts` turns a `Leg` into drive minutes and miles. `TripRouteService` adds `finalLeg`, the last leg, to the route it returns. Tests in `dayPlanner.test.ts` and `tripRouteService.test.ts`.
2. Client: `TripRoute` gains `finalLeg`. `ItineraryTimeline` takes the route's `finalLeg`, `roundTrip` and end label. The first drive reads "Leave <start> on <date>". The last day's drive leaves out the final leg, and a "Drive home" or "Drive to <end>" step closes the timeline, in its own day when the planner put it on one. Alerts move inside the stop card. Tests in `client/__tests__/Trips.integration.tsx`.
3. Screenshots of a multi-park round trip at 390 and 1280 px under `docs/screenshots/58/`.

`Itinerary.tsx` passes the live route to the timeline; that one-line prop change is the only edit there.
