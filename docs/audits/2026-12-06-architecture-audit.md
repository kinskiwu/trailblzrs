# Trailblzrs final architecture and design audit

Audited commit: `origin/main` at `1ab4f1d` (2026-12-06). Read-only.

Evidence runs on that commit:

- `cd client && npm test`: 17 suites, 187 tests passed. `npm run typecheck`: pass.
- `cd server && NPS_API_KEY=dummy-test-key npm test`: 160 passed, 1 failed (`Parks API › GET /api/parks returns parks`, see H3). `npm run typecheck`: pass.
- `npm run lint` at the root did not run: the root `node_modules` lacks `typescript-eslint` (`ERR_MODULE_NOT_FOUND`). Not a code finding.

Severity: **High** can lose or expose data, or let the app be abused, once it is public. **Medium** gives a wrong result or breaks the repo's own rules. **Low** is polish, cleanup or a narrow edge case.

## Status of the items found before the refactor

| Item | Status on `1ab4f1d` | Finding |
|---|---|---|
| No composition root | Open, partly improved: parks, plan and vehicles routers now have factories, but `app.ts` still imports the import-time default instances | M1 |
| Errors via `res.locals`, no error middleware, Express 4 | Open. Express is `4.21.2` | M2 |
| Domain types duplicated, no workspaces | Open, and the copies have drifted | M6 |
| Trip create needs a prior `GET /api/parks`; unknown parkId gives 500 | Open. A test asserts the 500 | M3 |
| Global trip list, no auth | Open, and worse than listed: any visitor can overwrite any trip | H1 |
| Client-supplied `route` stored unvalidated | Open | M4 |
| Forecasts never refreshed | Open; the client never calls `GET /api/forecast` | M5 |
| Offline note driven by online/offline events | Open | L7 |
| No rate limiting on OSRM and Geoapify proxies | Open, and CORS is open to every origin | H2 |
| "No IndexedDB" rule vs Workbox `maxEntries` | Open; needs an owner decision | L8 |
| Spec drifted from plan | Skipped (issue #33, in progress elsewhere) | none |
| Issue #88 `serviceUnavailableError` | Open: three controllers build their own 503 | M2 |
| Map pins overlap when parks are close | Open | L2 |
| MapLibre attribution links under 44 px | Closed as meets AA, see "Closed" | none |
| Second `Sheet` makes the first inert | Fixed in `ef41b84` for the inert attribute; an Escape issue remains, see Unproven | none |
| Offline after reload, trip cards show no photo | Open, and it affects every card, not just the first ten | M8 |

## Findings

### High

**H1. Any visitor can list every trip and overwrite it.** `issue (blocking)`
- Evidence: `GET /api/trips` returns every trip: `server/src/services/tripsService.ts:98-102` runs `find({}, …)` with no owner filter. `PUT /api/trips/:tripId` (`server/src/routes/tripsRouter.ts:49`) replaces any trip found by ID alone: `tripsService.ts:81-85`. There is no auth anywhere (`README.md:139`: "No accounts").
- How it breaks: visitor B opens `/trips`, sees visitor A's trip, taps Edit, and saves. A's parks, route and vehicle are replaced, and A has no copy to go back to. The v4 UUIDs do not help, because the list hands them out.
- Fix direction (owner decision D-1): keep "no accounts" but return a secret edit token on create, and require it on `PUT`. Or scope the list to trips this browser created, for example a client-held list of IDs in the URL or a cookie the server sets. Today's rule bans browser storage, so the decision has to say how a browser remembers which trips it created.

**H2. The server is an open, unthrottled proxy for its paid and rate-limited upstream APIs.** `issue (blocking)`
- Evidence: `server/src/app.ts:19` calls `cors()` with no options, so every origin is allowed. Nothing limits request rates per client (`grep -rn "rate-limit\|rateLimit\|helmet" server/src` returns nothing). The upstream throttles queue without a limit: `server/src/utils/throttle.ts:5-8` (`p-throttle`, `limit: 1`, `strict: true`, no queue cap). Geoapify gets 200 ms spacing (`geocodingService.ts:10`) and OSRM gets 1000 ms (`routingService.ts:10`). The 8 s axios timeout starts only after a call leaves the queue (`geocodingService.ts:86-94`).
- How it breaks: a page on any site loops `fetch('https://<host>/api/geocode?q=abc1')`, `abc2` and so on. Each distinct query misses the LRU cache and spends Geoapify quota from the server's key. At 1,000 queued calls, a real user's search waits about 200 s. `POST /api/plan` works the same way: the queue sends one OSRM call per second, so 120 queued plans make the last user wait two minutes. The OSRM policy forbids "excessive use" and lets the operator withdraw access at any time ([OSRM API usage policy](https://github.com/Project-OSRM/osrm-backend/wiki/Api-usage-policy)).

**H3. CI never runs the server unit tests, and one integration test calls the live NPS API.** `issue (blocking)`
- Evidence, part 1: `.agent-safeguards.toml` sets `tests = "npm test --prefix client && npm test --prefix server -- api.infrastructure"`. `.github/workflows/integration_tests.yml:74` runs only `--testMatch="**/__tests__/**/*.integration.?(ts)"`. So seven server unit suites never run in CI: `dayPlanner`, `forecastParsing`, `forecastService`, `geocodingService`, `routingService`, `tripBuilder` and `tripsService` (all `*.test.ts`).
- Evidence, part 2: `server/__tests__/parks.integration.ts:32` sets `Object.assign(ParksService.prototype, { apiClient: axiosMock })`. But `apiClient` is a constructor parameter property (`parksService.ts:59`), so each instance's own field hides the prototype value, and the mock is never used. With a dummy key the test fails against the real NPS API. The log shows `Failed to fetch parks: Request failed with status code 403`, then `Expected: 200 Received: 500`. In CI it passes only because `integration_tests.yml:72` gives it the real `NPS_API_KEY`.
- How it breaks: a regression in day planning, forecast parsing or trip building merges with green checks. The parks test fails whenever NPS is slow or down, or the key hits its quota, and it spends real key quota on every PR.

**H4. Saving a trip makes unbounded upstream calls with no timeout.** `issue (blocking)`
- Evidence: `server/src/services/forecastService.ts:67-76` makes three NWS calls per park with no `timeout`. Axios's default is `0`, meaning no timeout (`server/node_modules/axios/README.md:438`). `server/src/services/tripBuilder.ts:81-85` starts every park's forecast at once. `validateParkSelections` (`tripBuilder.ts:47-65`) has no maximum park count.
- How it breaks: when `api.weather.gov` accepts a connection and stalls, `POST /api/trips` and `PUT /api/trips/:id` hang with no end, and the client's save spinner never resolves. A body with 200 park selections (well under the 5 MB limit, `app.ts:21`) starts 600 NWS requests from one save.

### Medium

**M1. No composition root.** `issue (non-blocking)`
- Evidence: routers build services when the module loads: `routes/tripsRouter.ts:8-18`, `routes/forecastRouter.ts:6-8`, `routes/parksRouter.ts:39`, `routes/planRouter.ts:21-27`, `routes/vehiclesRouter.ts:18-20`. `parksService.ts:7-19` loads `.env` and throws during import when `NPS_API_KEY` is missing. `routingService.ts:7` and `geocodingService.ts:7` also call `getEnv()` at import. `createApp` accepts only `clientDist` (`app.ts:11-15`). The tests reach the real instances by patching prototypes: `grep -rn "spyOn(.*prototype" server/__tests__ | wc -l` gives `42`.
- How it breaks: no server test can import the app without `NPS_API_KEY` (`CLAUDE.md`, Commands). Three separate `ParksService` instances exist (parks, trips and plan routers). A prototype patch on a parameter property silently does nothing (H3). `AGENTS.md` asks that "the routers … build the real instances" with constructor injection, and the routes do the first part only through import side effects.

**M2. The error path is split three ways, and malformed JSON returns an HTML stack trace.** `issue (non-blocking)`
- Evidence: `trips`, `forecast` and `parks` pass errors through `res.locals` and copy the JSON error envelope six times (`tripsRouter.ts:22-28, 36-42, 50-56, 64-70`, `forecastRouter.ts:12-18`, `parksRouter.ts:9-15`). `plan` and `geocode` use `sendError` from `utils/errorResponses.ts:53`. `vehiclesController.ts:22-27` redefines `sendError`. Three controllers build a 503 inline (`geocodeController.ts:17`, `planController.ts:23`, `vehiclesController.ts:17`), which is what issue #88 asks to remove. `app.ts` has no error-handling middleware.
- Proof: posting the body `{"parkSelections":` to an app with the same `express.json({ limit: '5mb' })` returned `400 text/html; charset=utf-8 <!DOCTYPE html>… <pre>SyntaxError: Une…`. The page includes the stack trace whenever `NODE_ENV` is not `production`.
- How it breaks: the client API classes read `data.success` and `data.message` (`client/src/api/TripsApi.ts:26`). On this path they get HTML, so the user sees an axios message instead of the server's. Express 5 passes a rejected promise from an async handler to the error handler "as if calling `next(err)`" ([Express 5 migration guide](https://expressjs.com/en/guide/migrating-5.html)). That would make one error middleware the only error path.

**M3. Saving a trip depends on a `GET /api/parks` having cached its parks, and an unknown park gives 500.** `issue (non-blocking)`
- Evidence: `tripBuilder.ts:71-79` throws `MissingParksError` when a park is not in Mongo. `tripsController.ts:110-118` maps that to `serverError` (500). `server/__tests__/trips.integration.ts:132-144` asserts `500` and `'Missing parks in database. Ensure all parks are fetched via GET /api/parks first.'`. For the same input, `POST /api/plan` returns 400 (`planController.ts:18-20`).
- How it breaks: on a fresh database, or for a park on a page nobody has opened yet (for example a park opened through `?ids=`), every save fails with a server error that blames the server, and the client cannot fix it. One bad park ID from a client gets 500 from trips but 400 from plan.

**M4. The client-supplied `route` is stored without validation.** `issue (non-blocking)`
- Evidence: `requestValidation.ts:141-144` checks only that `route` is an object, then casts it. A script on this commit (`new Trip({...}).validateSync()` with the real `tripSchema`) printed:
  - `route: { days: 'x', geometry: [['a']] }` gives `Trip validation failed: route.days: Cast to embedded failed …`. The save then throws, and `tripsController.ts:50-54` returns 500 with that Mongoose text in `details`.
  - A route whose `days` name park `ZZZ` on `1999-01-01`, saved on a trip whose only park is `A` on `2027-01-01`, gives `valid`.
- How it breaks: a malformed route gives 500, not 400. A route that disagrees with the trip's parks is saved, and the itinerary and map then draw days and parks that are not in the trip.

**M5. Forecasts are frozen at save time, and `GET /api/forecast` has no client caller.** `issue (non-blocking)`
- Evidence: forecasts are written once in `buildTripDetails` (`tripBuilder.ts:81-107`). `tripsService.getTripById` (`tripsService.ts:113-118`) returns the stored document as it is. `grep -rn "api/forecast\|getForecast" client/src` finds nothing.
- How it breaks: NWS forecasts reach about seven days ahead, so a trip saved ten days before departure stores `EMPTY_FORECAST` and keeps showing no weather on the day it starts. A trip saved two days out still shows the old forecast a week later. Meanwhile the endpoint (`routes/forecastRouter.ts`, `controllers/forecastController.ts`) is unused code.

**M6. Domain types are copied by hand and have drifted. The repo has no workspaces.** `issue (non-blocking)`
- Evidence: `server/src/types.ts` (152 lines) and `client/src/types.ts` (153 lines) define the same `TripDay`, `TripRoute`, `PlannedDay`, `Place`, `Forecast` and others separately. Drift: the server returns `parkCode` and `imageAlt` for each park (`parksService.ts:103-108`), but the client `Park` type has neither, so `grep -rn "imageAlt\|parkCode" client/src` finds nothing and NPS alt text never reaches the UI. Validation limits are also copied: `client/src/pages/Plan.tsx:35-40` (`MIN_DRIVE_HOURS = 1`, `MAX_DRIVE_HOURS = 12`, `MAX_TRAVELERS = 15`) repeats `server/src/services/requestValidation.ts:14-15, 128`. The root `package.json` has no `workspaces`.
- How it breaks: a field added or renamed on one side compiles cleanly on both, then breaks at runtime. Park photos render without the NPS alt text the server already sends.

**M7. `GET /api/parks` writes every park in a row on every page view and accepts any `limit`.** `issue (non-blocking)`
- Evidence: `parksService.ts:124-129` awaits one `findOneAndUpdate` per park, one after another. `parksController.ts:41-42` takes `page` and `limit` from `parseInt` with no bounds. The NPS call has no timeout (`parksService.ts:93-96`) and nothing caches its result.
- How it breaks: `GET /api/parks?limit=500` makes about 470 sequential Mongo writes on every request. Each page view costs an NPS call plus `limit` writes. `?limit=-1` passes a negative limit and start through to NPS.

**M8. Offline trip cards show no photo.** `issue (non-blocking)`
- Evidence: each `TripCard` gets its photo URL from `useParksByIds` (`client/src/components/TripCard.tsx:20`), which calls `GET /api/parks?ids=…`. The service worker caches only `/api/trips` and NPS images (`client/vite.config.ts:51-72`, `isTripRequest` at `:8-9`).
- How it breaks: offline after a reload, the parks request fails, so every card on `/trips` has no image URL. The NPS photo is often already in the `nps-images` cache, but nothing asks for it. Fix: cache `GET /api/parks?ids=` with `NetworkFirst`, or have `TripSummary` include the first park's image.

### Low

**L1. Trip and plan validation disagree on dates.** `issue (non-blocking)`
- Evidence: `tripBuilder.ts:5, 41` checks `visitDate` against a regex only. `requestValidation.ts:44-48` (`isCalendarDate`) also rejects dates that do not exist. Each file has its own `Validation` type and its own `isNonEmptyString`, and the two disagree on whitespace (`tripBuilder.ts:29-34` vs `requestValidation.ts:9-11, 28-29`).
- How it breaks: `POST /api/trips` with `visitDate: '2027-02-30'` is accepted and stored. The same date in `POST /api/plan` returns 400.

**L2. Map pins overlap when parks are close.** `issue (non-blocking)`
- Evidence: each pin is a 44 × 44 px button (`client/src/components/ParksMap.module.css:6-10`). Nothing clusters them (`grep -rn cluster client/src` finds nothing).
- How it breaks: two parks closer than 44 px on screen, such as the Washington DC parks at the opening zoom, draw on top of each other, so the lower pin cannot be tapped.

**L3. Internal error text reaches the client.** `issue (non-blocking)`
- Evidence: every `serverError(…, errorMessage(err))` puts the caught error's message in `details`, for example `tripsController.ts:51-54`, `parksController.ts:50-53` and `forecastController.ts:39-42`.
- How it breaks: the M4 case returns Mongoose's path and cast text to the browser. No key appears in any of these messages, because the NPS and Geoapify errors are re-wrapped first (`geocodingService.ts:97-103`).

**L4. The NPS key travels in the query string for the parks list but in a header for alerts.** `suggestion`
- Evidence: `parksService.ts:84` sends `api_key` as a query parameter. `parksService.ts:175` sends `X-Api-Key`. NPS accepts both ([NPS developer guide](https://www.nps.gov/subjects/developer/guides.htm)). No current log line prints the URL, so nothing leaks today. A URL in a query string is the copy most likely to end up in a future log or trace.

**L5. The NWS User-Agent is a placeholder.** `nitpick`
- Evidence: `forecastService.ts:17` sends `'(national-parks-app, contact@myapp.com)'`. NWS requires a User-Agent that identifies the application, and contact details are optional ([NWS API docs](https://www.weather.gov/documentation/services-web-api)). This one names neither Trailblzrs nor a real contact.

**L6. The Plan page is one 365-line component.** `suggestion`
- Evidence: `client/src/pages/Plan.tsx:67-431` is a single component with 7 `useState` hooks. It breaks no rule, but it is the client's riskiest file to change.

**L7. "Offline" is known only from browser online/offline events.** `thought (non-blocking)`
- Evidence: `client/src/main.tsx:26` seeds `onlineManager` from `navigator.onLine`, and `client/src/lib/useIsOnline.ts` reads it. A network error already triggers the offline copy (`docs/decisions/2026-12-06-offline-trip-copy-on-network-error.md`), so data loads still work. Only the offline note can claim "online" while requests fail.

**L8. The "no IndexedDB" rule conflicts with the plan's own Workbox config.** `question (non-blocking)`
- Evidence: `CLAUDE.md:19` says "Client code never uses … IndexedDB". `client/vite.config.ts:56-57, 70` sets `maxEntries` and `maxAgeSeconds`, which the plan requires (`docs/superpowers/plans/2026-12-06-finish-trailblzrs.md:724`). Workbox's expiration plugin keeps its timestamps in IndexedDB ([workbox-expiration](https://developer.chrome.com/docs/workbox/modules/workbox-expiration)). App code stores nothing there. Owner decision D-2: reword the rule as "app code stores no data in …" or drop the expiration options.

### Code to delete or merge

- The `res.locals` responders in `tripsRouter.ts`, `forecastRouter.ts` and `parksRouter.ts` (`respondWith`), plus the local `sendError` and `unavailableError` in `vehiclesController.ts:16-27`. M2 replaces them with one error middleware and `serviceUnavailableError`.
- The validation helpers in `tripBuilder.ts:5, 29-65` merge into `requestValidation.ts` (L1).
- The four import-time `getEnv()` calls (`parksService.ts:7`, `routingService.ts:7`, `geocodingService.ts:7`, `dbConfig.ts:4`) merge into one config read in `index.ts` (M1).
- `GET /api/forecast` (`forecastRouter.ts`, `forecastController.ts`): either use it for refresh (T8) or delete it, per D-3.

### Closed

- **Attribution links under 44 px.** WCAG 2.2 SC 2.5.8 (Level AA) asks for 24 × 24 px, with an exception for inline text links. 44 × 44 px is SC 2.5.5, Level AAA ([2.5.8](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html), [2.5.5](https://www.w3.org/WAI/WCAG22/Understanding/target-size-enhanced.html)). The attribution links are inline text (`ParksMap.module.css:149-158`), so they meet AA. MapLibre's `AttributionControl` also has a `compact` option to collapse it if wanted.
- **Second `Sheet` makes the first inert.** `ef41b84` only marks elements that are not already inert, and on close restores only those (`client/src/components/Sheet.tsx:22-34`).

### Unproven

- `question (non-blocking)`: each open `Sheet` adds its own `document` `keydown` listener (`Sheet.tsx:28-31`), so one Escape would close every open sheet at once. Whether two sheets can be open together (`ParkDetail` and `ParksSearch`) was not reproduced.
- `thought (non-blocking)`: the `TripDraftProvider` value is a new object on every render (`TripDraftContext.tsx`), which re-renders every consumer. No slowness was measured.
- `thought (non-blocking)`: `VehicleService.cached` (`vehicleService.ts:140-151`) does not merge concurrent misses, so a burst for the same uncached vehicle fetches fueleconomy.gov once per request. No load test was run.

## Proposed refactor plan

The owner makes three decisions first. Each one shapes a task:

- **D-1 Trip ownership (H1):** edit token on create and required on `PUT`, or a scoped list, or accept the risk while the app is private.
- **D-2 IndexedDB rule wording (L8):** reword the rule, or drop Workbox expiration.
- **D-3 Forecast freshness (M5):** refresh on the itinerary through `GET /api/forecast`, or delete the endpoint and accept frozen forecasts.

Tasks in the same wave touch disjoint files and can run in parallel. Each wave starts once the one before it has merged. Every task is done when `npm run lint`, `npm test` and `npm run typecheck` pass in `client/` and `server/`, with a failing test written first through the seams `AGENTS.md` names. A task that changes client UI also attaches the 390 and 1280 px screenshots.

### Wave 1

| Task | Scope | Files | Done when |
|---|---|---|---|
| **T1 Fix the parks test seam** (H3) | Build the parks router in the test with `createParksRouter(new ParksController(new ParksService(axiosMock, 'test-key', mockPark)))`, and mount it once. | `server/__tests__/parks.integration.ts` | The suite passes with `NPS_API_KEY=dummy` and no network (proved by an unreachable `apiClient`). |
| **T2 One trip-input validator** (M4, L1, H4 cap) | Move `validateParkSelections` into `requestValidation.ts` and use `isCalendarDate`. Cap park selections and plan `parkIds` (for example at 30). Validate `route`: `days[].date` is a calendar date, `days[].parkIds` is a subset of the selections, `geometry` is numeric `[lon, lat]` pairs under a size cap. Bad input gets 400. | `server/src/services/requestValidation.ts`, `server/src/services/tripBuilder.ts`, `server/src/controllers/tripsController.ts`, their unit tests | Tests cover `2027-02-30`, a route naming a park outside the selections, a non-numeric geometry and 31 parks, each returning 400. |
| **T3 Offline trip-card photos** (M8) | Add a `NetworkFirst` runtime cache for `GET /api/parks?ids=`, with the same timeout as trips. | `client/vite.config.ts`, a client test of the route matcher | Offline after a reload, trip cards show their photos (headless check as in `docs/decisions/2026-12-06-pwa-headless-check.md`). |
| **T4 Map pin overlap** (L2) | Cluster pins with a MapLibre GeoJSON `cluster` source and a cluster button that zooms in, or offset pins that collide. | `client/src/components/ParksMap.tsx`, `ParksMap.module.css`, `client/__tests__/ParksMap.integration.tsx` | Two parks 1 km apart render as one tappable cluster at zoom 3 and as two pins after zooming in. |

### Wave 2

| Task | Scope | Files | Done when |
|---|---|---|---|
| **T5 CI runs every server test** (H3, gate PR) | Change the `tests` command to `npm test --prefix server` with a dummy `NPS_API_KEY`. Keep the live-API suite separate and optional. | `.agent-safeguards.toml`, `.github/workflows/integration_tests.yml` | The `check` job runs all 15 server suites without secrets. |
| **T6 Server composition root** (M1) | `index.ts` reads the config once and builds every service and controller. `createApp(deps)` takes routers or controllers. Routers export factories only. Services read no `process.env` and do not throw at import. Tests build the app with stubs instead of prototype spies. | `server/src/index.ts`, `app.ts`, `routes/*`, `config/*`, the import-time lines in `services/parksService.ts`, `routingService.ts` and `geocodingService.ts`, `server/__tests__/*.integration.ts` | `grep -rn "spyOn(.*prototype" server/__tests__` returns nothing. No server suite needs `NPS_API_KEY`. `CLAUDE.md` Commands no longer mentions the import-time key. |
| **T7 Shared domain package** (M6) | Add npm workspaces with a `shared/` package that exports the domain types and validation limits. `client/src/types.ts` and `server/src/types.ts` re-export from it, and `Plan.tsx` imports the limits. Add `imageAlt` to `Park` and use it as photo alt text. | root `package.json` and lockfiles, `shared/`, both `types.ts`, `client/src/pages/Plan.tsx`, the photo components | Only one copy of each domain type exists. Park photos use the NPS alt text. |
| **T8 Forecast freshness** (M5, per D-3) | Add a `ForecastApi` and a `useForecast` hook, and have the itinerary refresh the forecast for days within NWS range. Or, if D-3 says delete, remove the endpoint and its tests. | `client/src/api/ForecastApi.ts`, `client/src/queries/forecast.ts`, `ApiProvider.tsx`, `main.tsx`, `pages/Itinerary.tsx`, or the forecast route and controller | The itinerary shows a current forecast for a trip saved before it was in range. |

### Wave 3

| Task | Scope | Files | Done when |
|---|---|---|---|
| **T9 One error path on Express 5** (M2, #88, L3) | Upgrade to Express 5. Services throw typed errors, one error middleware maps them to the JSON envelope, and controllers write only the success response. Add `serviceUnavailableError`. Malformed JSON and bodies over 5 MB get the JSON envelope. `details` carries no internal error text. | `server/package.json`, `app.ts`, `controllers/*`, `routes/*`, `utils/errorResponses.ts` | `res.locals.error` no longer exists. A malformed body returns `400 application/json`. Issue #88 is closed. |
| **T10 Upstream resilience** (H4, M7, L4, L5) | Give every upstream call a timeout. Cap concurrent forecast calls per save. Cache NWS `points` lookups. `getParks` uses one `bulkWrite`, clamps `page` and `limit`, sends `X-Api-Key`, and caches pages briefly. Set a real NWS User-Agent. | `server/src/services/forecastService.ts`, `parksService.ts`, `tripBuilder.ts` | Tests prove a stalled NWS call fails within the timeout, a 30-park save makes at most N calls at once, and `?limit=500` makes one Mongo call. |

### Wave 4

| Task | Scope | Files | Done when |
|---|---|---|---|
| **T11 Abuse limits** (H2) | Allow only the app's own origin through CORS. Add per-IP rate limits on `/api/geocode`, `/api/plan` and trip writes, using a maintained package such as `express-rate-limit`. Cap the throttle queue and answer 503 when it is full. | `server/src/app.ts`, `server/src/utils/throttle.ts`, `server/package.json` | Tests show a request from another origin gets no CORS headers, the 31st request in a minute gets 429, and a full queue gets 503 at once. |
| **T12 Park catalog sync** (M3) | Load the whole NPS catalog into Mongo at startup and refresh it daily, or fetch missing parks on demand. An unknown park ID gets 400 from trips, as it does from plan. | `server/src/services/parksService.ts`, `server/src/index.ts`, `server/src/controllers/tripsController.ts`, `trips.integration.ts` | Saving a trip on an empty database succeeds. The test at `trips.integration.ts:132` asserts 400. |

### Wave 5

| Task | Scope | Files | Done when |
|---|---|---|---|
| **T13 Trip ownership** (H1, per D-1) | Build the model D-1 picks, for example an edit token returned on create, stored hashed, and required on `PUT`. | `server/src/models/tripSchema.ts`, `services/tripsService.ts`, `controllers/tripsController.ts`, `client/src/api/TripsApi.ts`, `contexts/TripDraftContext.tsx` | A `PUT` without the token gets 403. The list no longer exposes trips this browser did not create, if D-1 chooses that. |

L6 (split `Plan.tsx`) and the Unproven items are left out of the plan. T7 and T8 touch `Plan.tsx` and the itinerary, which is the natural time to split them if the owner wants.

TL;DR: before going public, fix open trip editing (H1), the open upstream proxies (H2), CI skipping server unit tests (H3) and upstream calls with no timeout (H4). Then 13 tasks in five waves clear the rest.
