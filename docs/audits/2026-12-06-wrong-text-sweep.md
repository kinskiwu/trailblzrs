# Wrong-text and typo sweep, branch at 3efa1a9 (2026-12-06)

Only one real misspelling: "Eror" at `server/src/utils/errorResponses.ts:28`.

Wrong or stale text:
- `server/src/services/forecastService.ts:17` placeholder NWS User-Agent `(national-parks-app, contact@myapp.com)`.
- `server/src/services/parksService.ts:15-19` error says `API_KEY is not defined`; the variable is `NPS_API_KEY`.
- `server/src/services/parksService.ts:123` comment "Save parks to MongoDB if they are new" is wrong: the upsert updates every time.
- `package.json:4` description says "7-day" adventures.
- `server/src/routes/tripsRouter.ts:48` says PUT replaces park selections; it replaces the whole trip including route and vehicle.
- `server/src/routes/parksRouter.ts:26` comment omits `state` and `ids`.
- `client/src/components/ParksSearch.tsx:25-26` "Search parks on this page" (accurate today, wrong once search is catalog-wide).
- `client/src/components/ItineraryTimeline.tsx:35` "Forecast available within 7 days of your visit" reads as a promise.
- `README.md:139` "No accounts".
- `docs/Trailblzrs-Api-Design.md` is stale throughout: PUT marked "to be implemented", "at least 5 park selections", POST response shape wrong (real: 201 `{ data: { tripId } }`), missing `route`/`vehicle` body fields, missing endpoints (trips list, alerts, plan, geocode, vehicles, fuel-prices), missing `ids` param, missing `parkCode`/`imageCredit`/`imageAlt`, wrong forecast shape, missing upstreams (Geoapify, OSRM, fueleconomy.gov). H2 used as title.

JSDoc wrong for TypeScript (types in braces disagree with signatures, or wrong return): `server/src/index.ts:14`, `server/src/config/dbConfig.ts:9`, `server/src/utils/errorResponses.ts:14-16,30,40-42`, `server/src/services/tripsService.ts:48-51` (returns `{ tripId }`, is an upsert), `server/src/services/forecastService.ts:28-30`, `server/src/services/parksService.ts:70-73,142-143` (missing `state`), controllers' `@param {Request}` lines.

Comments that restate code (delete under the repo's comment rule): `server/src/index.ts:36`, `server/src/app.ts:18,23,28,35`, `parksService.ts:77,80,87,92,102`, `parksController.ts:40`, `tripsRouter.ts:7,13,...`, `forecastRouter.ts:5`, `server/__tests__/setup.ts:4,9`.

Test drift: `server/__tests__/api.infrastructure.integration.ts:6-28` tests a hand-copied app, not `createApp`.

Error text lost: `forecastService.ts:54` wraps every failure as `Failed to fetch forecast`, so line 89's message never surfaces.
