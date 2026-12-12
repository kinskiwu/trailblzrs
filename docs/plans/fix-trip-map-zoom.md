# Trip map fit padding (#44)

## Goal

The 220 px trip map gives most of its height to the route.

## Steps

1. In `client/__tests__/TripMap.test.tsx`, give the map mock a `getDiv()` with a settable `clientHeight`.
   Add one parametrized test of the `fitBounds` padding for a 220 px map and a 600 px map.
2. In `client/src/components/TripMap.tsx`, scale the vertical padding to the map's height, as `fitPaddingFor` in `ParksMap.tsx` does.
   Cap the vertical padding at 30% of the height, so a 220 px map keeps 70% for the route.
3. Use the same function for `defaultBounds`, with the 220 px height from `TripMap.module.css`.
4. `TripRouteMap` renders `TripMap`, so it needs no change of its own.
5. Take before shots from main on port 5173 and after shots once the lead serves this branch.
