# Exports name the trip (#69)

## Steps

1. Add `slugify` to the client and an `exportFileName` helper in `client/src/lib/exportTrip.ts`: `utah-loop-2026-12-15.gpx`, or `2026-12-15.gpx` when the name slugs to nothing.
2. `toGpx` takes the trip title, the stops and the optional live route. It writes the title as GPX metadata, the start waypoint, the parks in visit order, and the end waypoint for a one-way trip.
3. `toIcs` takes the trip id, title, days and optional live route. Each event title starts with the trip title. When the route's last day falls after the last park day, it adds a "Drive home" or "Drive to <end>" event on that day.
4. `shareTrip` takes the trip title and shares "<title> · Trailblzrs".
5. `ExportMenu` takes the trip name and builds the title with `tripTitle`. `Itinerary.tsx` passes the name to `ExportMenu` and the title to its cover share button.

## Tests

- `client/__tests__/exportTrip.test.ts`: GPX and ICS text, parametrized over a round trip and a one-way trip; file names for a named, unnamed and symbol-only trip.
- `client/__tests__/ExportMenu.test.tsx`: download names and the share title.
