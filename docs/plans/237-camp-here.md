# Camp here (#237)

Park detail lists campgrounds with a booking link. Read-only.

- Server: `ParkFacilitiesService` takes `campgroundModel: Pick<typeof Campground, 'find'>`. Each request reads the park's campgrounds and `enrichedAt.campgrounds`, and adds `campgrounds` and `campgroundsSyncedAt` to the response. Nothing is copied into `parkfacilities`.
- Parsing: a pure `toCampgroundSummary` in `parkFacilitiesParsing.ts` keeps `reservationUrl` only when `isTrustedBookingUrl` accepts it.
- Client: `InThePark` gains a "Camp here" sub-section with three states: not synced, synced with none, and a list with an optional booking link.
- Tests: one supertest happy path, one service table, one fail-closed UI test.
- Docs: facilities section of `docs/Trailblzrs-Api-Design.md`.
