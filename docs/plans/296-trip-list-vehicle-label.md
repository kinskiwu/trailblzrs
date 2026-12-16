# Trip list carries the vehicle label (#296)

1. Server: add `vehicle.label` to the list projection and return it as `vehicleLabel` from `summarizeTrip`; add the field to `TripSummary` in `server/src/types.ts`.
2. Client: add `vehicleLabel?: string` to `TripSummary` in `client/src/types.ts`.
3. `TripCard` reads `summary.vehicleLabel`; drop its `useTrip` call and the `fetchIfMissing` prop. `TripList` drops `prefetchedIds`. `useTrip` loses its `fetchIfMissing` argument, which only the card used.
4. Keep `usePrefetchTrips` and `MAX_PREFETCHED_TRIPS`.
5. Tests: server list includes the label; card renders the label and never calls `getTrip`; prefetch still runs. Remove the two tests for the per-card fetch beyond the tenth trip, and give fixtures `vehicleLabel`.
