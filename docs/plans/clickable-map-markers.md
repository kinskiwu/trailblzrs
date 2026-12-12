# Plan: clickable map markers (#5)

1. Add a failing `MapMarker` test: a marker built with `clickable` passes `clickable: true` to `AdvancedMarker`, and a default marker passes `clickable: false`.
2. Add an optional `clickable` prop to `MapMarker` and forward it.
3. Pass `clickable` from the park pin and cluster markers in `ParksMap`.
4. Check in the running app that a click on a pin opens its card and a click on a cluster zooms in.
