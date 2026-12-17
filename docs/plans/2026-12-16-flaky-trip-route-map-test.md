# Flaky TripRouteMap online test (#332)

## Cause

`TripRouteMap` loads `TripMap` with `lazy()`. The map can mount with no parks before `useParksByIds` resolves. The test finds the map with `findByTestId`, then checks `data-parks` once, so it fails when the map mounts first.

## Steps

1. Make the parks stub resolve after the map mounts, and see the test fail.
2. Wait for `data-parks` with `waitFor`, and see it pass.
3. Run the client suite 20 times in a row, and under load.
