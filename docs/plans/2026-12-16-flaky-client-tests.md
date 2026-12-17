# Flaky client tests (#332)

## Cause

`TripRouteMap` loads `TripMap` with `lazy()`. The map can mount with no parks before `useParksByIds` resolves. The test finds the map with `findByTestId`, then checks `data-parks` once, so it fails when the map mounts first.

`ExportMenu`'s download test builds its expected `.ics` with a second `toIcs` call. The `ics` library stamps `DTSTAMP` from the real clock, so the test fails when a second passes between the two calls.

## Steps

1. Make the parks stub resolve after the map mounts, and see the test fail.
2. Wait for `data-parks` with `waitFor`, and see it pass.
3. Shift the clock between the download and the expected `.ics`, and see the test fail.
4. Freeze the clock with `freezeClockAt`, and see it pass.
5. Run the client suite 20 times in a row, and under load.
