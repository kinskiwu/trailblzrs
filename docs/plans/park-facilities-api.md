# Plan: park facilities API (#209)

## Order
1. Fixture slices from recorded NPS samples in `server/__tests__/fixtures/`.
2. Failing tests: `parkFacilitiesParsing.test.ts`, `parkFacilitiesService.test.ts`, `parkFacilities.integration.ts`.
3. `parkFacilitiesParsing.ts`: `toFacilityPlace`, `toVisitorCenter`, `isTrustedBookingUrl`.
4. `parkFacilitiesModel.ts` and `ParkFacilitiesService`.
5. `ParkFacilitiesController`, `createParkFacilitiesRouter`, `buildRouters.ts`, `app.ts`, `index.ts`.
6. `docs/Trailblzrs-Api-Design.md` facilities section.

## Notes
- No new package: the repo has no distance helper, and nearest-first inside one park needs only a flat-earth comparison.
- A refresh calls `/amenities/parksplaces` and `/visitorcenters` once each; `limit=200` covers every park.
- The 503 carries "Park facilities are unavailable" in `details`, as `toApiError` maps `UpstreamUnavailableError`.
- The plan file is deleted in the last commit.
