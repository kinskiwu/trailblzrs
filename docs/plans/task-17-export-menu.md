# Task 17: export menu with native share (#114)

1. `toExportStops(parkIds, parks)` in `client/src/lib/exportTrip.ts`: stored parks with numeric coordinates become `ExportStop[]` in visit order. Test first.
2. `ExportMenu` in `client/src/components/ExportMenu.tsx`. It takes optional `share`, `copy` and `download` helpers that default to `navigator.share`, `navigator.clipboard.writeText` and a `Blob` plus `<a download>` download. Tests first, with stubs for the helpers:
   - Share calls `share` with the trip link.
   - Without `share`, the link is copied and "Link copied" shows.
   - An `AbortError` from `share` shows no message.
   - "Download GPX" is hidden without a route.
   - GPX and calendar buttons download `trailblzrs-<startDate>.gpx` and `.ics` with the builders' output.
3. `Trips.tsx`: one block replaces `<ExportButton />` with `<ExportMenu />`; stops come from `useParksByIds(visitOrder(route))`. Delete `ExportButton.tsx`.
4. Run `npm test` and `npm run typecheck` in `client/`, and `npm run lint` at the root.

Packages checked: `file-saver` would add a dependency for a six-line `Blob` download that the plan specifies; `navigator.share` is a platform API. No new package.
