# Decision: the GPX file holds stops and no track

Date: 2026-12-06. Decided by: repo owner.

Google's terms bar exporting content created from Google's routes, and the route line comes from the Routes API. The owner approved the recommendations in `docs/superpowers/plans/2026-12-06-google-maps-migration.md` with the words "Approve as recommended".

- **S6, GPX:** stops only, with no route line. `toGpx(stops)` writes one `<wpt>` per park in visit order from NPS coordinates and no `<trk>`.
- **Availability:** "Download GPX" shows for any trip with stops, because the file needs no route.
- **Route in another app:** "Open in Google Maps" links carry the trip into Google's own app.

The design is the "Export" section of `docs/superpowers/specs/2026-12-06-finish-trailblzrs-design.md`.
