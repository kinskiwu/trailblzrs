# Google Maps Platform migration: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace OpenFreeMap, Geoapify and OSRM with Google Maps Platform, and stop storing route geometry, drive times and place labels in MongoDB.

**Architecture:**
- **Server:** `RoutingService` calls Routes API, `GeocodingService` calls Places API (New) and Geocoding API. Both take their HTTP client and key through the constructor, with no defaults. A saved trip stores place IDs and day lists. `GET /api/trips/:tripId/route` rebuilds the route on open and never stores or caches it.
- **Client:** every map is a Google map (`@vis.gl/react-google-maps`). Place search is suggestion, then resolve, under one session token. MapLibre leaves the app.

**Tech Stack:**
- Server: Express 5, axios, `uuid` (already a dependency), Jest with supertest.
- Client: React 19, TanStack Query 5, `@vis.gl/react-google-maps` ^1.10.2, Jest with Testing Library.
- Removed: `maplibre-gl`, `react-map-gl`, `p-throttle`.

**Spec:** `docs/superpowers/specs/2026-12-06-finish-trailblzrs-design.md`, section "Google Maps Platform" (from line 197). Read it with this plan. Where the plan is silent, the spec decides. Accounts plan: `docs/superpowers/plans/2026-12-06-accounts-architecture-ux.md` and its spec `docs/superpowers/specs/2026-12-06-accounts-architecture-ux-design.md`.

## Global Constraints

- **Order:** accounts Tasks 0–3 merge first. This plan runs next. Accounts Tasks 4–16 run after it. No Google task starts until the owner approves this plan, and no code task (G3 onward) starts until G0 and G1 have merged.
- **State assumed from accounts Tasks 0–3:**
  - Services and controllers take every dependency through the constructor, with no defaults. Only `server/src/index.ts` and `server/scripts/*` build real objects.
  - `loadConfig(env): Config` in `server/src/config/loadConfig.ts`. Google keys join `Config` there.
  - Express 5 with one `errorHandler` and the typed errors in `server/src/utils/httpErrors.ts`: `ValidationError` (400), `NotFoundError(resource)` (404), `UpstreamUnavailableError` (503). `GeocodingUnavailableError` and `RoutingUnavailableError` extend `UpstreamUnavailableError`; this plan changes only the reason strings they are built with.
  - Routers are factories. `AppRouters` and `AppDeps` are in `server/src/app.ts`. Tests build apps with `buildTestApp(routers, options)`.
  - CI runs every server test with no secrets.
- **Keys:**
  - `GOOGLE_MAPS_SERVER_KEY` lives in `server/.env` and the host's environment only. It is optional in `loadConfig`: when absent, a call throws the service's unavailable error ("GOOGLE_MAPS_SERVER_KEY is not set"), as the Geoapify key does today.
  - `VITE_GOOGLE_MAPS_BROWSER_KEY` and `VITE_GOOGLE_MAPS_MAP_ID` live in `client/.env.local` (git-ignored). The browser key reaches the browser by design; its HTTP referrer and API restrictions protect it.
  - No log line, error message, response body or test fixture holds a key. Tests assert it.
  - Agents never read or write `server/.env*`.
- **Retired:** `GEOAPIFY_API_KEY` (`Config.geoapifyApiKey`) and `OSRM_URL` (`Config.osrmUrl`). The task that replaces each service removes it from `Config`, `server/env.example`, the README environment table, tests and fixtures.
- **Routes API:**
  - `POST https://routes.googleapis.com/directions/v2:computeRoutes`, headers `X-Goog-Api-Key` and `X-Goog-FieldMask`.
  - `travelMode: 'DRIVE'`, `routingPreference: 'TRAFFIC_UNAWARE'`.
  - The body sets `polylineEncoding: 'GEO_JSON_LINESTRING'`. Without it Google answers `encodedPolyline`, and `geoJsonLinestring` stays empty (developers.google.com/maps/documentation/routes/reference/rest/v2/TopLevel/computeRoutes). The spec's mask lists `geoJsonLinestring` but not this body field.
  - Plan mask: `routes.legs.duration,routes.legs.distanceMeters,routes.polyline.geoJsonLinestring,routes.optimizedIntermediateWaypointIndex`. Reopen mask: the same without `routes.optimizedIntermediateWaypointIndex`.
- **Places and Geocoding:**
  - Autocomplete: `POST https://places.googleapis.com/v1/places:autocomplete`, body `{ input, includedRegionCodes: ['us'], sessionToken }`.
  - Details: `GET https://places.googleapis.com/v1/places/{placeId}`, query `sessionToken`, mask `id,location,formattedAddress`.
  - Reverse: `GET https://maps.googleapis.com/maps/api/geocode/json`, params `latlng` and `key`. Geocoding answers errors in a `status` field (`OK`, `ZERO_RESULTS`, `OVER_QUERY_LIMIT`, `OVER_DAILY_LIMIT`, `REQUEST_DENIED`, `INVALID_REQUEST`, `UNKNOWN_ERROR`); every status except `OK` is an error.
  - Search starts at 3 characters. A session token is a UUID v4 (Google allows at most 36 ASCII characters).
- **Limits:** plan `parkIds` at most 25 (`MAX_PLAN_PARKS`). Upstream timeout 8,000 ms on every Google call, as `UPSTREAM_TIMEOUT_MS = 8000` exported from `server/src/services/upstream.ts` and imported by each service file that calls out.
- **What is stored (terms of service):** a trip stores `startPlaceId`, `endPlaceId`, `roundTrip`, `maxDriveHours`, and `days` as `{ date, parkIds }`. It never stores Google coordinates, labels, route geometry, `driveMinutes`, `distanceMiles` or `longDrive`. The server never caches Google answers; `GeocodingService` has no cache. The route response sends `Cache-Control: no-store`.
- **Attribution:** the map keeps its Google logo. A search list shows Google attribution.
- **Client DI:** API classes keep their `http = axios` default; `ApiProvider` supplies them. Client tests render with `ApiProvider` stubs, a fresh `QueryClient` with `retry: false`, and mock `@vis.gl/react-google-maps`. No test calls Google or needs a key.
- **Copy, verbatim:** "Map unavailable" (no browser key); "Map and drive times need a connection"; "Plan up to 25 parks at a time".
- **Storage rule:** "Trailblzrs client code stores no data in localStorage, sessionStorage or IndexedDB. The service worker's Cache Storage and Workbox's own cache metadata are allowed." The live route lives only in the TanStack Query in-memory cache.
- **Repo workflow:** as in the accounts plan. One issue and one draft PR per task, with the PR template filled in and no labels. Commits all lowercase except identifiers, with no attribution lines. Gate files go in their own PR (G0 only). Client UI PRs commit 390 and 1280 px before and after screenshots under `docs/screenshots/<issue>/`. Say in each PR what existing package or helper was checked.
- **Done** for every task: `npm run lint` at the root, plus `npm test` and `npm run typecheck` in `client/` and `server/`, all pass. The PR's required checks also pass.

## Task order and independence

| Task | Runs after | Independent of |
| --- | --- | --- |
| G0 gate PR (rules) | owner approves this plan | G1, G2 |
| G1 docs PR (decisions, finish plan) | owner approves this plan | G0, G2 |
| G2 owner setup and live checks (no PR) | owner approves this plan | G0, G1 |
| G3 routing | G0, G1; G2 checks 1–3 before merge | G7, G11 |
| G4 geocoding | G3; G2 check 6 before merge | G7, G11 |
| G5 plan limit and stored route | G4 | G7, G11 |
| G6 trip route endpoint | G5 | G7, G11 |
| G7 service worker exclusions | G0, G1 | G3–G6, G8–G12 files; must merge before G8 |
| G8 client data layer, place picker and route consumers | G7 | G3–G6 (client files only; stubs stand in for the server) |
| G9 map components | G8; G2 Step 1 (keys exist, used locally on G9's branch) | G11 |
| G10 Google Maps links | G9 | G11 |
| G11 legal pages | G0, G1, owner supplies text | G3–G10 (touches `App.tsx` and new files only) |
| G12 README and sweep | all others | none |

- Strict order inside the server chain (G3, G4, G5, G6): they share `types.ts`, `loadConfig.ts`, `index.ts`, `app.ts` and the README.
- Strict order inside the client chain (G8, G9, G10): they share `types.ts`, `Plan.tsx`, `Itinerary.tsx`, `Trips.integration.tsx` and `TripRouteMap.integration.tsx`.
- The server chain and the client chain share no files. They may run at the same time, but run one focus at a time unless the owner says otherwise. Either way, `main` is half-migrated until G9 merges, which is why the keys wait (G2 Step 2).
- G12 checks the whole result, so it is last.
- G7 comes before the client chain, not last as in the spec's order, so the service worker never caches a route response, even between merges.

## Deviations from the spec

- `polylineEncoding: 'GEO_JSON_LINESTRING'` is added to the Routes request body (see Global Constraints).
- `RoutingService.optimize` takes `LatLon[]` instead of `Place[]`. Callers that pass `Place[]` still compile; park points carry no place ID.
- `GeocodingService.resolve` takes an optional `sessionToken`, because reopening a trip resolves labels outside any search session.
- "Open in Google Maps" follows the spec's split rule. When a half of a long day still has more than 3 waypoints (a day of 8 or more parks), that half splits in two again, because a link holds at most 3 waypoints.
- Reopening a trip of 11 to 25 parks bills as Compute Routes Pro, not Essentials. Essentials covers at most 10 intermediates (developers.google.com/maps/billing-and-pricing/sku-details/routes). The Pro daily quota of 161 therefore covers both planning and reopening large trips.
- If G2 check 1 shows Google refuses a round trip with equal `origin` and `destination`, G3 stops and asks the owner instead of choosing a workaround.

## Review Focus

1. **26 parks selected:** `POST /api/plan` returns 400, and the planner shows "Plan up to 25 parks at a time" without sending the request. Tests in G5 and G8.
2. **Google's routing fails or its quota is used up** (HTTP 429 or 403, or `{}` with no routes): `POST /api/plan` returns 503 with the JSON envelope and no key in the body. Reopening a saved trip still shows the parks, with "Map and drive times need a connection". Tests in G3, G6 and G8.
3. **Browser key missing:** every map slot shows "Map unavailable", and the rest of the app works. Test in G9.
4. **A trip saved before the migration** (old `route` with `start`, `end` and `geometry`, and no `startPlaceId`): `GET /api/trips/:tripId/route` returns 404, and the itinerary lists the parks without a map. Editing it and saving without replanning succeeds, because the PUT omits `route`. Tests in G6 and G8.
5. **Suggestions come back empty or `suggestions` is absent:** search returns `[]`, not an error. After a selection the next search uses a new session token. Tests in G4 and G8.

---

### Task G0: Rule rewording (gate PR)

**Files:** Modify `AGENTS.md`: the line "Use no Google APIs. API keys stay in the server's environment file and never reach the client or a log." `CLAUDE.md` mirrors `AGENTS.md`: the `sync-claude-md` pre-commit hook regenerates it. The PR holds only these two files. Never hand-edit `CLAUDE.md`.

**Interfaces:** Produces the key rule that Global Constraints "Keys" restates.

- [ ] **Step 1: Confirm the line is there.** Run `git grep -n "Use no Google APIs" -- AGENTS.md CLAUDE.md`. Expected: one line in each file.
- [ ] **Step 2:** Replace the line in `AGENTS.md` with: "Google Maps Platform is allowed. `GOOGLE_MAPS_SERVER_KEY` stays in the server's environment file. The browser key `VITE_GOOGLE_MAPS_BROWSER_KEY` is public by design and is limited by HTTP referrer and by API. No key reaches a log, an error message or a test fixture. Trips store Google place IDs and no other Google content."
- [ ] **Step 3:** Commit through the hook: `git add AGENTS.md && git commit -m "docs: allow google maps platform in the project rules"`. If the hook rewrites `CLAUDE.md` and stops the commit, run `git add CLAUDE.md` and commit again.
- [ ] **Step 4: Verify.** Run `git diff --name-only origin/main` (expected: exactly `AGENTS.md` and `CLAUDE.md`) and `git grep -n "Use no Google APIs" -- AGENTS.md CLAUDE.md` (expected: nothing). Run `npm run lint`. Open a draft PR.

### Task G1: Decision records and finish-plan rewrite (docs PR)

**Files:**
- Create: `docs/decisions/2026-12-06-google-maps-platform.md`, `docs/decisions/2026-12-06-google-content-not-stored.md`, `docs/decisions/2026-12-06-gpx-stops-only.md`.
- Modify: `docs/superpowers/plans/2026-12-06-finish-trailblzrs.md`.

**Interfaces:** Produces the three decisions G3–G11 cite. Each record follows `docs/decisions/2026-12-06-family-accounts.md`: title, "Date: 2026-12-06. Decided by: repo owner.", then bullets with the owner's words where they gave them.

- [ ] **Step 1:** Write the records:
  - `google-maps-platform`: the owner chose Google Maps Platform for map, place search, reverse lookup and routing. It replaces the non-goal "Any Google API" in the finish spec and the plan's "no Google APIs" constraint. It records decisions S1 (no MapLibre on any screen), S2 (budget and per-day quotas) and S3 (host undecided; no IP restriction yet) from this plan's "Decisions".
  - `google-content-not-stored`: trips store place IDs only, and the route is rebuilt on open. It records decision S4 (the visit order and dates a trip stores).
  - `gpx-stops-only`: the GPX file holds stops and no track. It records decision S6.
  Quote the owner's approval as "Decisions" gives it.
- [ ] **Step 2:** Rewrite the finish plan rows from the spec's "Plan changes" table, so each part describes the current design and carries no "replaced" or "removed" note:
  - Tech Stack line and the Global Constraints "External services" bullet (line 24) become: "External services: Google Maps Platform (Maps JavaScript API, Places API (New), Geocoding API, Routes API), NPS, NWS. Two keys: a server key in `server/.env` and a restricted browser key."
  - Review Focus 5 becomes "Google's routing call fails or the daily quota is used up".
  - Phase 2 intro, Task 8, Task 10, Tasks 11 and 24, Tasks 12 and 23, Task 15, Tasks 16 and 17, Task 18, Tasks 20 and 21: apply the spec's table row for each. Point to this plan's task for detail instead of copying it.
- [ ] **Step 3: Verify.** Run `git grep -n -i -E "openfreemap|openstreetmap|osrm|geoapify|maplibre|createThrottle|no google apis" -- docs/superpowers/plans/2026-12-06-finish-trailblzrs.md`. Expected: nothing. Run `npm run lint`. Commit `docs: record the google maps decisions and rewrite the finish plan`. Open a draft PR.

### Task G2: Owner setup and live checks (no PR)

The owner does this. Agents never read the keys. Results go in a comment on the issue of the task that needs them.

- [ ] **Step 1: Cloud console.** Create a billing account and a $5 monthly budget (decision S2). If the account is upgraded from free trial, set per-day quotas: 322 on Place Details, Geocoding, Compute Routes Essentials, Autocomplete Requests and Dynamic Maps (Maps JavaScript API map loads), and 161 on Compute Routes Pro. Create the server key (API restriction to Places API (New), Geocoding API, Routes API; no IP restriction until the host is chosen, decision S3). Create the browser key (HTTP referrer restriction to the app's origins; API restriction to Maps JavaScript API). Create a Map ID.
- [ ] **Step 2: Keys wait for G9.** Put `GOOGLE_MAPS_SERVER_KEY` in `server/.env`, and `VITE_GOOGLE_MAPS_BROWSER_KEY` and `VITE_GOOGLE_MAPS_MAP_ID` in `client/.env.local`, only once G9 has merged. The one exception is G9's own branch, which runs with the keys locally for its Steps 5 and 6. Until then a half-migrated `main` could save Google geometry (G3 before G5) or draw a Google route on MapLibre (G3 before G9). Without the key, every Google call answers 503 and nothing Google reaches the app. Two flows on `main` stay broken while it is half-migrated: place search from G4 until G8 (the request and response shapes change), and saving an edit of a trip with a pre-migration route from G5 until G8 (the client still sends the old route shape, which G5 rejects with 400). The checks below use the key from the owner's shell only.
- [ ] **Step 3: Check 1, round trip with `origin` equal to `destination` and optimization (blocks G3).** Run (with the key exported in the shell):

```bash
curl -s -X POST https://routes.googleapis.com/directions/v2:computeRoutes \
  -H 'Content-Type: application/json' -H "X-Goog-Api-Key: $GOOGLE_MAPS_SERVER_KEY" \
  -H 'X-Goog-FieldMask: routes.legs.duration,routes.legs.distanceMeters,routes.polyline.geoJsonLinestring,routes.optimizedIntermediateWaypointIndex' \
  -d '{"origin":{"location":{"latLng":{"latitude":36.17,"longitude":-115.14}}},"destination":{"location":{"latLng":{"latitude":36.17,"longitude":-115.14}}},"intermediates":[{"location":{"latLng":{"latitude":38.29,"longitude":-111.26}}},{"location":{"latLng":{"latitude":37.2,"longitude":-112.98}}},{"location":{"latLng":{"latitude":37.59,"longitude":-112.19}}}],"travelMode":"DRIVE","routingPreference":"TRAFFIC_UNAWARE","optimizeWaypointOrder":true,"polylineEncoding":"GEO_JSON_LINESTRING"}' \
  | jq '{legs: (.routes[0].legs | length), index: .routes[0].optimizedIntermediateWaypointIndex, first: .routes[0].polyline.geoJsonLinestring.coordinates[0]}'
```

  Expected: `legs` is 4, `index` is a permutation of 0, 1, 2, and `first` is close to `[-115.14, 36.17]`. That one result settles check 1 (an accepted round trip) and check 2 (`[lng, lat]` order). If the call is refused, record the error; G3 waits for the owner's decision.
- [ ] **Step 4: Check 3, one intermediate (blocks G3).** Repeat Step 3 with only the first intermediate. Record whether `optimizedIntermediateWaypointIndex` is present, absent or empty. G3 treats absent or empty with one intermediate as `[0]` either way, so this check confirms the fixture shape.
- [ ] **Step 5: Check 4, referrer format (G9 runs it).** No Google map exists before G9, so G9 Step 5 records the referrer entry that lets the Vite dev server (`http://localhost:5173`) load the map.
- [ ] **Step 6: Check 5, browser storage (G9 runs it).** Whether the Maps JavaScript API writes to `localStorage`, `sessionStorage` or IndexedDB is checked in G9 Step 6, because the browser key is needed there.
- [ ] **Step 7: Check 6, Place Details error codes (before G4 merges).** Call `GET https://places.googleapis.com/v1/places/<id>` with header `X-Goog-FieldMask: id` three times: a made-up ID, a truncated real ID, and a real ID with a wrong key. Record each HTTP status and `error.status`. The docs do not give them. G4 maps only a 404 to "place not found".

### Task G3: Config and Routes API routing (retires `OSRM_URL`)

**Files:**
- Modify: `server/src/services/routingService.ts`, `server/src/services/tripPlanner.ts`, `server/src/types.ts`, `server/src/config/loadConfig.ts`, `server/src/index.ts`, `server/env.example`, `README.md` (the `OSRM_URL` row), `server/__tests__/routingService.test.ts`, `server/__tests__/loadConfig.test.ts`, `server/__tests__/plan.integration.ts` (the `OSRM answered 429` fixture string, and `parkPlace` at lines 56–60, which loses `label` so the `optimize` assertions at lines 90 and 141 match `{ lat, lon }`), and any test from accounts Tasks 1–3 (`server/__tests__/support/stubs.ts`, `errorHandler.test.ts`) that builds `RoutingUnavailableError` with an OSRM reason string.
- Create: `server/__tests__/fixtures/routesCompute.json`, `server/__tests__/fixtures/routesDirections.json`.
- Delete: `server/__tests__/fixtures/osrmTrip.json`.

**Interfaces:**
- Consumes: `Config`, `loadConfig` from accounts Task 1; `RoutingUnavailableError` (extends `UpstreamUnavailableError`).
- Produces:
  ```ts
  export interface Config { /* accounts fields */ googleMapsServerKey?: string }   // osrmUrl is gone
  export interface LatLon { lat: number; lon: number }
  export type RouteWaypoint = { placeId: string } | LatLon
  import { UPSTREAM_TIMEOUT_MS } from './upstream.js'                       // routingService.ts
  // tripPlanner.ts: loadParkPlaces(parkIds, parksService): Promise<LatLon[]>   (was Place[]; parks have no place ID)
  export class RoutingService {
    constructor(apiClient: Pick<typeof axios, 'post'>, apiKey: string | undefined)
    optimize(points: LatLon[], opts: { roundTrip: boolean }): Promise<OptimizedRoute>   // points = [start, ...parks, end?]; OptimizedRoute unchanged
    directions(waypoints: RouteWaypoint[]): Promise<{ legs: Leg[]; geometry: [number, number][] }>   // first = origin, last = destination, middle = intermediates in the given order
  }
  ```

- [ ] **Step 1: Write failing tests** in `routingService.test.ts`. Fixtures are written by hand from the documented response shape: `routesCompute.json` holds 3 intermediates, `optimizedIntermediateWaypointIndex: [2, 0, 1]`, 4 legs with `duration: "1234s"` and `distanceMeters`, and a `geoJsonLinestring` of `[lng, lat]` pairs.
  - `optimize` posts to `https://routes.googleapis.com/directions/v2:computeRoutes` with `headers['X-Goog-Api-Key'] === 'test-key'`, the plan mask in `X-Goog-FieldMask`, and `timeout: 8000`.
  - Body, round trip with 3 parks: `origin` and `destination` both `{ location: { latLng: { latitude, longitude } } }` of the start, `intermediates` the 3 parks in input order, `optimizeWaypointOrder: true`, `travelMode: 'DRIVE'`, `routingPreference: 'TRAFFIC_UNAWARE'`, `polylineEncoding: 'GEO_JSON_LINESTRING'`. One-way: `destination` is the last point and `intermediates` excludes it.
  - Order mapping: index `[2, 0, 1]` gives `order` `[0, 3, 1, 2]` for a round trip and `[0, 3, 1, 2, 4]` for a one-way trip (input indices; the start is 0, intermediate `i` is input `i + 1`, the end is last).
  - Legs: `"1234s"` and `5000` give `{ durationSec: 1234, distanceM: 5000 }`. Geometry equals the fixture's `coordinates`.
  - One intermediate with no `optimizedIntermediateWaypointIndex` gives `order` `[0, 1]` for a round trip and `[0, 1, 2]` for a one-way trip. Three intermediates with no index throws `RoutingUnavailableError`.
  - `{}` (no `routes`) throws `RoutingUnavailableError`. A rejected call with `new AxiosError('boom', 'ERR_BAD_REQUEST', { headers: { 'X-Goog-Api-Key': 'test-key' } } as never, undefined, { status: 403 } as never)` throws `RoutingUnavailableError` whose message contains "Google Routes answered HTTP 403" and not `test-key`.
  - `new RoutingService(post, undefined).optimize(...)` throws "GOOGLE_MAPS_SERVER_KEY is not set" and never calls `post`.
  - `directions([{ placeId: 'S' }, { lat: 1, lon: 2 }, { placeId: 'S' }])`: body `origin: { placeId: 'S' }`, `intermediates: [{ location: { latLng: { latitude: 1, longitude: 2 } } }]`, no `optimizeWaypointOrder` key, the reopen mask; returns `{ legs, geometry }` from `routesDirections.json`.
  - `loadConfig({ MONGODB_URI: 'm', NPS_API_KEY: 'k', GOOGLE_MAPS_SERVER_KEY: 'g' }).googleMapsServerKey === 'g'`; without the variable the key is present with the value `undefined`; `Object.keys(loadConfig({ MONGODB_URI: 'm', NPS_API_KEY: 'k' })).sort()` equals the exact list of `Config` keys, which leaves out the retired URL key.
- [ ] **Step 2:** Run `cd server && npm test -- routingService loadConfig`. Expected: FAIL.
- [ ] **Step 3:** Implement per the Interfaces block.
  - Strip errors to a status, as `GeocodingService` does today, because axios errors carry request config.
  - Delete the `createThrottle` use, `osrmUrl`, the OSRM constants, any leftover `getEnv` import and the `createThrottle` test.
  - In `tripPlanner.ts`, `loadParkPlaces` returns `LatLon[]` (`{ lat, lon }` only), so G4's `Place.placeId` does not reach park points.
  - `index.ts` builds `new RoutingService(axios, config.googleMapsServerKey)`.
  - Remove `OSRM_URL` from `server/env.example` and the README table, and add `GOOGLE_MAPS_SERVER_KEY` to both.
- [ ] **Step 4:** Run `cd server && npm test && npm run typecheck`. Then, from the repo root, run `git grep -n -i -E "osrm|getEnv" -- server/src server/__tests__ server/env.example` and `git grep -n "OSRM_URL" -- README.md`. Expected: pass, and both greps print nothing. The README's Data row and Credits still name OSRM until G12. Commit `feat(server): route and order stops with the routes api`.

### Task G4: Places and Geocoding (retires `GEOAPIFY_API_KEY`, the search cache and the throttle)

**Files:**
- Modify: `server/src/services/geocodingService.ts`, `server/src/controllers/geocodeController.ts`, `server/src/routes/planRouter.ts` (the factory takes the same controllers; adds one route), `server/src/types.ts`, `server/src/config/loadConfig.ts`, `server/src/index.ts`, `server/package.json` and `server/package-lock.json` (`npm uninstall p-throttle`), `server/env.example`, `README.md` (the `GEOAPIFY_API_KEY` row), `server/__tests__/geocodingService.test.ts`, `server/__tests__/loadConfig.test.ts`, `server/__tests__/plan.integration.ts` (the geocode tests), and any test from accounts Tasks 1–3 that builds `GeocodingUnavailableError` with a Geoapify reason string.
- Create: `server/__tests__/fixtures/placesAutocomplete.json`, `placeDetails.json`, `geocodeReverse.json`.
- Delete: `server/__tests__/fixtures/geoapifyAutocomplete.json`, `geoapifyReverse.json`, `server/src/utils/throttle.ts`.

**Interfaces:**
- Consumes: `LatLon` (G3); `NotFoundError`, `ValidationError`.
- Produces:
  ```ts
  import { UPSTREAM_TIMEOUT_MS } from './upstream.js'                       // geocodingService.ts
  export interface Place { placeId: string; label: string; lat: number; lon: number }
  export interface PlaceSuggestion { placeId: string; label: string }
  export class GeocodingService {
    constructor(apiClient: Pick<typeof axios, 'get' | 'post'>, apiKey: string | undefined)
    search(query: string, sessionToken: string): Promise<PlaceSuggestion[]>     // at most 5; blank query returns [] with no call
    resolve(placeId: string, sessionToken?: string): Promise<Place>
    reverse(lat: number, lon: number): Promise<Place>
  }
  // GET /api/geocode?q&sessionToken -> { suggestions }
  // GET /api/geocode/place?placeId&sessionToken -> { place }
  // GET /api/geocode/reverse?lat&lon -> { place }   (unchanged shape, Place now has placeId)
  ```
  `Config.geoapifyApiKey` is removed.

- [ ] **Step 1: Write failing tests.**
  - `search`: posts to the autocomplete URL with body `{ input: 'zion', includedRegionCodes: ['us'], sessionToken: T }`, `X-Goog-Api-Key`, `timeout: 8000`. The fixture's `suggestions` map to `{ placeId, label }` from `placePrediction.placeId` and `placePrediction.text.text`; a suggestion holding only `queryPrediction` is skipped; more than 5 are cut to 5. A body with no `suggestions` returns `[]`.
  - `resolve('ChIJabc', T)`: gets `https://places.googleapis.com/v1/places/ChIJabc` with `params: { sessionToken: T }` and `X-Goog-FieldMask: id,location,formattedAddress`; returns `{ placeId: 'ChIJabc', label, lat, lon }`. A `placeId` of `a/b` is requested as `a%2Fb`. A Google 404 throws `NotFoundError('Place')`. A 400 or 403 throws `GeocodingUnavailableError`, because a bad key also fails with one of them. Without a token, `params` has no `sessionToken` key.
  - `reverse(37.2, -112.9)`: gets `https://maps.googleapis.com/maps/api/geocode/json` with `params: { latlng: '37.2,-112.9', key: 'test-key' }`; returns `{ placeId: place_id, label: formatted_address, lat, lon }` from `geometry.location`. `status: 'ZERO_RESULTS'` throws `GeocodingUnavailableError` ("no place found at 37.2,-112.9"). `OVER_QUERY_LIMIT`, `OVER_DAILY_LIMIT`, `REQUEST_DENIED` and any other non-`OK` status throw `GeocodingUnavailableError` ("Google Geocoding answered <status>") and never repeat `error_message`.
  - A rejected `get` with an `AxiosError` whose message and `config.url` contain `key=test-key` throws an error whose message does not contain `test-key`. No key: "GOOGLE_MAPS_SERVER_KEY is not set". Two identical searches call `post` twice (no cache).
  - Integration (`plan.integration.ts`, stub service): `GET /api/geocode?q=zi` returns 400; `?q=zion` with no `sessionToken`, or with `sessionToken=abc`, returns 400; a valid UUID v4 returns 200 and `data.suggestions`. `GET /api/geocode/place` without `placeId` returns 400, and a stub throwing `GeocodingUnavailableError` returns 503.
- [ ] **Step 2:** Run `cd server && npm test -- geocodingService plan.integration loadConfig`. Expected: FAIL.
- [ ] **Step 3:** Implement per the Interfaces block. Validate the token with `validate` and `version` from the existing `uuid` package (version 4). Put the `place` route on the router the other geocode routes use. Delete the throttle, the LRU cache and `p-throttle`; keep `lru-cache` (`vehicleService` uses it). Remove `GEOAPIFY_API_KEY` from `Config`, `env.example` and the README table.
- [ ] **Step 4:** Run `cd server && npm test && npm run typecheck`. Then, from the repo root, run `git grep -n -i -E "geoapify|createThrottle|p-throttle|getEnv" -- server/src server/__tests__ server/env.example server/package.json` and `git grep -n "GEOAPIFY_API_KEY" -- README.md`. Expected: pass, and both greps print nothing. The README's Data row, prerequisites and Credits still name Geoapify until G12. Commit `feat(server): search, resolve and reverse places with google`.

### Task G5: Plan limit and the stored route shape

**Files:**
- Modify: `server/src/app.ts` (the 5 MB body limit and its comment, "Saved trips carry the full route geometry", go: trips carry no geometry, so `express.json()` keeps its default; the test at `server/__tests__/plan.integration.ts:345-358` that posts 20,000 geometry points goes with it), `server/src/types.ts`, `server/src/models/tripSchema.ts`, `server/src/services/requestValidation.ts`, `server/src/services/tripPlanner.ts` (types only), `server/src/controllers/planController.ts` (only if the limit needs a new message path), `server/__tests__/requestValidation.test.ts` (create if accounts Task 4 has not), `server/__tests__/plan.integration.ts`, `server/__tests__/trips.integration.ts`, `server/__tests__/tripsService.test.ts`.

**Interfaces:**
- Produces:
  ```ts
  export const MAX_PLAN_PARKS = 25                       // requestValidation.ts
  export interface StoredDay { date: string; parkIds: string[] }
  export interface StoredRoute { startPlaceId: string; endPlaceId: string; roundTrip: boolean; maxDriveHours: number; days: StoredDay[] }
  export function validateStoredRoute(input: unknown): Validation<StoredRoute>   // copies only these fields; a round trip stores endPlaceId equal to startPlaceId; a day may have parkIds: [] (planDays can add a return-drive day)
  // TripExtras.route and Trip.route become StoredRoute; TripRoute (live, from POST /api/plan) keeps start, end, days: PlannedDay[] and geometry
  ```
  `validatePlace` now also requires a non-empty string `placeId`, so `PlanRequest.start` and `end` are `Place` with `placeId`.

- [ ] **Step 1: Write failing tests.**
  - `validatePlanRequest` with 26 `parkIds` returns `ok: false` with a message containing "25"; 25 returns `ok: true`. A `start` with no `placeId` returns `ok: false`. `POST /api/plan` with 26 parks returns 400 and the stub routing service is never called.
  - `validateStoredRoute` with a body that also holds `geometry`, `start: { label }`, `driveMinutes` and `longDrive` returns exactly the five stored fields. A missing `startPlaceId` or `days: 'x'` returns `ok: false`. A round trip whose `endPlaceId` differs from `startPlaceId` returns `ok: false`. A day with `parkIds: []` is accepted.
  - `POST /api/trips` with a route holding `geometry` and `start.label`: the `extras.route` the stub service receives has the five fields and nothing else. `Trip.schema.path('route.geometry')` is `undefined`, and `route.startPlaceId` and `route.days` exist.
- [ ] **Step 2:** Run `cd server && npm test -- requestValidation plan.integration trips.integration tripsService`. Expected: FAIL.
- [ ] **Step 3:** Implement. `validateTripExtras` calls `validateStoredRoute` in place of its cast. The schema drops `placeSchema` use for `route`, `geometry`, `driveMinutes`, `distanceMiles` and `longDrive`, and gains `startPlaceId`, `endPlaceId`, `roundTrip`, `maxDriveHours` and `days: [{ date, parkIds }]`. A PUT already replaces the whole `route`, which clears old fields on trips saved before this change.
- [ ] **Step 4:** Run `cd server && npm test && npm run typecheck`. Expected: PASS. Commit `feat(server): store place ids and day lists, not route geometry`. The PR body says accounts Task 4 finds `MAX_PLAN_PARKS` and the route shape already in place, and types `TripBody.route` as `StoredRoute`.

### Task G6: Rebuild a saved trip's route on open

**Files:**
- Create: `server/src/services/tripRouteService.ts`, `server/src/controllers/tripRouteController.ts`, `server/src/routes/tripRouteRouter.ts`, `server/__tests__/tripRouteService.test.ts`, `server/__tests__/tripRoute.integration.ts`.
- Modify: `server/src/services/dayPlanner.ts`, `server/__tests__/dayPlanner.test.ts`, `server/src/app.ts` (`AppRouters.tripRoute`, mounted at `/api/trips`), `server/src/index.ts`, and `server/__tests__/support/buildTestApp.ts` if it fills missing routers from a fixed key list.

**Interfaces:**
- Consumes: `RoutingService.directions`, `GeocodingService.resolve` (G3, G4); `StoredRoute` (G5); `NotFoundError`.
- Produces:
  ```ts
  export const describeDays = (i: { days: StoredDay[]; legs: Leg[]; maxDriveMinutes: number }): PlannedDay[]   // dayPlanner.ts; day k takes the next days[k].parkIds.length legs, the last day also takes the final leg
  export class TripRouteService {
    constructor(tripsService: Pick<TripsService, 'getTripById'>, parksService: Pick<ParksService, 'getParksByIds'>, routingService: Pick<RoutingService, 'directions'>, geocodingService: Pick<GeocodingService, 'resolve'>)
    getTripRoute(tripId: string): Promise<TripRoute>
  }
  export class TripRouteController { constructor(service: Pick<TripRouteService, 'getTripRoute'>); getTripRoute: RequestHandler }
  export const createTripRouteRouter: (c: TripRouteController) => Router    // GET /:tripId/route
  // GET /api/trips/:tripId/route -> { success: true, data: { route: TripRoute } }, header Cache-Control: no-store
  ```

- [ ] **Step 1: Write failing tests.**
  - `describeDays`: days `[{ d1, [A, B] }, { d2, [C] }]` with legs of 10, 20, 30 and 40 minutes (600, 1200, 1800, 2400 s) and 16,093.44 m each. Day 1 is `driveMinutes: 30, distanceMiles: 20`; day 2 is `driveMinutes: 70, distanceMiles: 20`. `longDrive` follows `planDays`: true when a single leg exceeds the limit. So with `maxDriveMinutes: 45` both days are `longDrive: false` (day 2's total of 70 does not count), and with `maxDriveMinutes: 35` day 2 is `true`. A trailing day with `parkIds: []` takes only the final leg.
  - `getTripRoute`, stored round-trip trip with start `S` and days `[A, B]`: `directions` receives `[{ placeId: 'S' }, A coords, B coords, { placeId: 'S' }]` in visit order, and `resolve` is called once, with `'S'` and no token. The result has `start` and `end` equal to the resolved place, `roundTrip`, `maxDriveHours`, `days` from `describeDays`, and `geometry`. A one-way trip ends with `{ placeId: endPlaceId }` and resolves both IDs.
  - A missing trip throws `NotFoundError('Trip')`. A trip with no `route`, or a route with no `startPlaceId` (saved before the migration), throws `NotFoundError('Route')`. A stored park missing from `getParksByIds`, or without coordinates, throws `NotFoundError('Park')`. A `legs` count other than parks plus 1 throws `RoutingUnavailableError`.
  - Integration: `GET /api/trips/abc/route` returns 200 with `Cache-Control: no-store`; unknown trip 404; a stub routing service throwing `RoutingUnavailableError` gives 503 with `success: false` and a body without the test key.
  - Type seam: the stub `tripsService` offers only `getTripById`, so the service cannot write.
- [ ] **Step 2:** Run `cd server && npm test -- dayPlanner tripRoute`. Expected: FAIL.
- [ ] **Step 3:** Implement. `describeDays` reuses the `closeDay` rounding of `planDays`. The controller sets the header and lets thrown errors reach `errorHandler`. `index.ts` builds the four dependencies, the service, controller and router.
- [ ] **Step 4:** Run `cd server && npm test && npm run typecheck`. Expected: PASS. Commit `feat(server): rebuild a saved trip's route on open`.

G6 adds no rate limiting. The route endpoint's own limit (decision P4) lands with accounts plan Task 7.

### Task G7: Service worker leaves Google-backed responses alone

**Files:**
- Create: `client/src/pwa/isTripRequest.ts`, `client/__tests__/isTripRequest.test.ts`.
- Modify: `client/vite.config.ts` (import the predicate in place of the inline `isTripRequest`).

**Interfaces:** Produces `isTripRequest({ url }: { url: URL }): boolean`. It is true for `/api/trips` and `/api/trips/<id>`, and false for `/api/trips/<id>/route`, `/api/geocode`, `/api/geocode/place`, `/api/geocode/reverse` and `/api/plan`. `generateSW` serialises a function `urlPattern` with `toString()`, so the predicate uses no imports and no module-level constants.

- [ ] **Step 1: Write the failing test** with those five false paths and the two true cases.
- [ ] **Step 2:** Run `cd client && npm test -- isTripRequest`. Expected: FAIL (module missing).
- [ ] **Step 3:** Move the predicate to `client/src/pwa/isTripRequest.ts`, and make it false for any path ending in `/route`.
- [ ] **Step 4:** Run `cd client && npm test && npm run typecheck && npm run build`. Then, from the repo root, run `grep -c "/route" client/dist/sw.js`. Expected: PASS, and the count is at least 1, so the built service worker holds the self-contained predicate. Commit `fix(client): keep google-backed responses out of the service worker`.

### Task G8: Client data layer, place picker and route consumers

G8 changes the route types, so it also updates every component that reads `Trip.route` or saves a route. The map library stays MapLibre until G9.

**Files:**
- Create: `client/src/lib/storedRoute.ts`, `client/src/lib/sessionToken.ts`, `client/__tests__/storedRoute.test.ts`.
- Modify:
  - `client/src/types.ts`, `client/src/api/PlanApi.ts`, `client/src/api/TripsApi.ts`;
  - `client/src/queries/plan.ts`, `client/src/queries/trips.ts`;
  - `client/src/contexts/TripDraftContext.tsx`, `client/src/components/StartPointPicker.tsx`;
  - `client/src/pages/Parks.tsx` (saves `routeForSave`), `client/src/pages/Plan.tsx` (25-park limit; `TripRouteMap` props), `client/src/pages/Itinerary.tsx` (live route from `useTripRoute`; Edit passes it to `startEditing`);
  - `client/src/components/TripRouteMap.tsx` (new props; outline without a route line), `client/src/components/visitOrder.ts`, `client/src/components/TripCard.tsx` (no miles from the stored route);
  - `client/src/lib/exportTrip.ts` and `client/src/components/ExportMenu.tsx` (GPX of stops only, no longer gated on a route), `client/__tests__/exportTrip.test.ts`, `client/__tests__/ExportMenu.test.tsx`;
  - `client/__tests__/support/unusedApis.ts` (it lists every `PlanApi` method, so the new ones go in) and the `stubApis` helpers that build `PlanApi` or `TripsApi` stubs;
  - `client/__tests__/Parks.integration.tsx`, `Plan.integration.tsx`, `Trips.integration.tsx`, `TripRouteMap.integration.tsx`, plus the API, hook, draft and picker tests that cover the changed signatures;
  - `client/__tests__/dataLayer.integration.tsx` (its `SAVED_ROUTE`, lines 25–43, becomes a stored route, its trips stub gains `getTripRoute`, and the case at lines 141–149 expects the map from the `getTripRoute` answer), `client/__tests__/tripTotals.test.ts` (its places gain `placeId`), and `client/__tests__/ParksMap.integration.tsx:81` (its inline trips stub gains `getTripRoute`);
  - any other test that `cd client && npm run typecheck` flags for building a `Place`, a `TripRoute`, a `Trip.route` or an API stub.

**Interfaces:**
- Consumes: the server contracts of G4–G6, as stubs.
- Produces:
  ```ts
  export interface LatLon { lat: number; lon: number }                     // client/src/types.ts
  export interface Place { placeId: string; label: string; lat: number; lon: number }
  export interface PlaceSuggestion { placeId: string; label: string }
  export interface StoredRoute { startPlaceId: string; endPlaceId: string; roundTrip: boolean; maxDriveHours: number; days: { date: string; parkIds: string[] }[] }   // TripBody.route
  export interface LegacyRoute { days: { date: string; parkIds: string[] }[] }   // what the client reads from a trip saved before G5 (no startPlaceId)
  // Trip.route: StoredRoute | LegacyRoute.  TripRoute (live, from POST /api/plan and GET /api/trips/:tripId/route) is unchanged.
  export const MAX_PLAN_PARKS = 25
  export const toStoredRoute = (route: TripRoute): StoredRoute
  export const isStoredRoute = (route: StoredRoute | LegacyRoute | undefined): route is StoredRoute   // has a startPlaceId
  export const newSessionToken = (): string                                 // lib/sessionToken.ts: crypto.randomUUID(); tests mock this module
  PlanApi.searchPlaces(text: string, sessionToken: string): Promise<PlaceSuggestion[]>
  PlanApi.resolvePlace(placeId: string, sessionToken: string): Promise<Place>
  TripsApi.getTripRoute(tripId: string): Promise<TripRoute>
  usePlaceSearch(text: string, enabled: boolean, sessionToken: string)    // query key includes the token
  useResolvePlace()                                                      // mutation { placeId, sessionToken } -> Place
  useTripRoute(tripId: string | undefined, enabled: boolean)             // runs only when enabled and online; Itinerary passes isStoredRoute(trip.route); retry false; in-memory only
  visitOrder(route: { days: { parkIds: string[] }[] }): string[]
  toGpx(stops: ExportStop[]): string                                     // one <wpt> per stop in the given order, no <trk>
  ExportMenu props: route?: TripRoute (live) stays in the props type for G10's links but is not destructured until G10 (lint bans unused vars); "Download GPX" shows for any trip with stops
  // every suite that renders StartPointPicker mocks lib/sessionToken, so no test depends on jsdom's crypto.randomUUID
  // draft state: editingRoute: StoredRoute | null, set by startEditing (null for a legacy route), cleared with plannedRoute by add, remove and clear
  TripDraftValue.startEditing(trip: Trip, liveRoute?: TripRoute): void   // plannedRoute = liveRoute ?? null
  TripDraftValue.routeForSave: StoredRoute | null    // plannedRoute ? toStoredRoute(plannedRoute) : editingRoute
  TripRouteMap props: { storedRoute: StoredRoute; route?: TripRoute; activeDay?: string }
  ```

- [ ] **Step 1: Write failing tests.**
  - `toStoredRoute` of a live route keeps only the five fields. `isStoredRoute` is false for a route with no `startPlaceId`.
  - `PlanApi`: `searchPlaces('zion', T)` calls `get('/api/geocode', { params: { q: 'zion', sessionToken: T } })` and returns `data.suggestions`; `resolvePlace` calls `/api/geocode/place` with `{ placeId, sessionToken }`; `TripsApi.getTripRoute('abc')` calls `/api/trips/abc/route` and returns `data.route`.
  - Draft: after `startEditing(trip)` with a stored route, `routeForSave` equals `trip.route`; with a legacy route it is `null`; after `startEditing(trip, live)` it equals `toStoredRoute(live)`; after `removeParkSelection` or `addParkSelection` it is `null`; after `applyPlan(selections, route)` it equals `toStoredRoute(route)`.
  - `StartPointPicker` (stub `PlanApi`, `newSessionToken` mocked to return `'t1'` then `'t2'`): typing "zion" calls `searchPlaces` with `'t1'`; clicking a suggestion calls `resolvePlace` with `'t1'` and then `onChange` with the full `Place`; typing again after the selection calls `searchPlaces` with `'t2'`; the list shows Google attribution and no Geoapify or OpenStreetMap link. A search result with no suggestions renders no list.
  - `Plan.integration.tsx`: with 26 parks selected the "Plan my route" button is disabled and "Plan up to 25 parks at a time" shows, and `plan` is not called.
  - `Parks.integration.tsx`: the test "creating a planned trip sends the route and vehicle" now expects `route` with exactly the five stored fields.
  - `Trips.integration.tsx`, on the `Itinerary` page with a `TripsApi` stub:
    - The edit test ("Edit loads selections, Save calls PUT with the route") expects the PUT `route` to be `toStoredRoute` of the `getTripRoute` stub's answer. With `getTripRoute` rejecting, it expects the stored route unchanged. For a legacy trip, the PUT has no `route` key.
    - Online with `getTripRoute` resolved: drive totals, the timeline's `driveDays` and `startLabel`, and the map come from it.
    - Online with `getTripRoute` rejecting with 503: the park list shows with "Map and drive times need a connection", there are no drive totals, and nothing throws.
    - Offline: `getTripRoute` is not called, and the outline shows stop dots, no `polyline` element and the same note.
    - A legacy trip: `getTripRoute` is not called, the parks list shows, and there is no map section.
  - `TripRouteMap.integration.tsx` renders `TripRouteMap` with `storedRoute` alone (the outline and the note) and with `route` (the map).
  - `TripCard` for a trip with a stored route shows no miles and does not call `getTripRoute`.
  - `toGpx`: 2 stops give 2 `<wpt>` in order, and the string contains no `<trk`. Names are XML-escaped as today.
  - `ExportMenu`: "Download GPX" shows for a trip with stops and no `route`. The two `Trips.integration.tsx` GPX tests (today at lines 426 and 449, "Download GPX waits for / is hidden when the route parks…") follow the new rule: GPX waits only for the park list, and its file has no `<trk>`. GPX order comes from `visitOrder` of the stored route when there is one, else from the trip's day order.
- [ ] **Step 2:** Run `cd client && npm test`. Expected: FAIL.
- [ ] **Step 3:** Implement.
  - The picker creates its token once (lazy `useState(newSessionToken)` or a ref filled on first use, never `useRef(newSessionToken())`, which calls it on every render) and replaces it with `newSessionToken()` after `resolvePlace` succeeds.
  - `useTripRoute` takes `enabled` from `useIsOnline()`.
  - `tripTotals(route: TripRoute, vehicle?)` stays as it is and only ever gets the live route.
  - `Parks.tsx` sends `routeForSave` and keeps sending `vehicle` only with a route.
  - The outline note reads "Map and drive times need a connection".
- [ ] **Step 4:** From the repo root, run `npm run lint`, then `cd client && npm test && npm run typecheck`. Expected: PASS. Take screenshots of Plan, Itinerary and My trips at 390 and 1280 px. Commit `feat(client): store place ids, search by suggestion, gpx of stops`.

### Task G9: Google map components

G9 swaps the map library only. Route data, props and copy are G8's.

**Files:**
- Create: `client/src/components/GoogleMapsProvider.tsx`, `client/src/components/MapCanvas.tsx`, `client/.env.example`, `client/__tests__/MapCanvas.test.tsx`, `client/__tests__/TripMap.test.tsx` (the integration suites mock `../src/components/TripMap`, so `TripMap` gets its own test).
- Modify:
  - `client/package.json` and `client/package-lock.json` (`npm install @vis.gl/react-google-maps@^1.10.2`, `npm uninstall maplibre-gl react-map-gl`);
  - `client/src/main.tsx`, `client/src/vite-env.d.ts`;
  - `client/src/components/TripMap.tsx`, `ParksMap.tsx`, `MapMarker.tsx` and their CSS modules (the `.maplibregl-*` rules go);
  - `client/__tests__/ParksMap.integration.tsx` and `MapMarker.test.tsx` (their mocks of `react-map-gl/maplibre` become mocks of `@vis.gl/react-google-maps`).

**Interfaces:**
- Consumes: `TripRouteMap` props (G8).
- Produces:
  ```ts
  <GoogleMapsProvider apiKey?: string mapId?: string>      // wraps APIProvider; with no apiKey, children see "unavailable"
  <MapCanvas className?>{children}</MapCanvas>             // <Map mapId> when available, else <p>Map unavailable</p>
  ```
  `main.tsx` passes `import.meta.env.VITE_GOOGLE_MAPS_BROWSER_KEY` and `VITE_GOOGLE_MAPS_MAP_ID`. The map components use `AdvancedMarker` and `Polyline` from the library.

- [ ] **Step 1: Write failing tests**, mocking `@vis.gl/react-google-maps` (`APIProvider`, `Map`, `AdvancedMarker`, `Polyline`, and `useMap` returning one hoisted `{ fitBounds }` object, so the same `jest.fn()` is seen on every render).
  - `MapCanvas` with no key renders "Map unavailable" and no `Map`; with a key it renders `Map` with the `mapId`.
  - `TripMap`: one `AdvancedMarker` per park; `Polyline` gets `path` equal to the geometry converted from `[lng, lat]` to `{ lat, lng }`; `fitBounds` is called once.
  - `ParksMap` renders one marker per park, as the MapLibre test did. Suites that render a map wrap it in `GoogleMapsProvider` with `apiKey: 'test-key'` (the library is mocked, so no call leaves the test), or they get "Map unavailable" and no markers.
  - The G8 `Trips.integration.tsx` and `TripRouteMap.integration.tsx` cases still pass unchanged (they mock `TripMap` itself).
- [ ] **Step 2:** Run `cd client && npm test`. Expected: FAIL.
- [ ] **Step 3:** Implement. CSS never hides, moves or restyles Google's logo or terms links (`.gm-style`). The only allowed rule there undoes `base.css`'s 44 px minimum on `a` and `button` inside `.gm-style`, as the `.maplibregl-ctrl-attrib` rules do today.
- [ ] **Step 4:** Run `cd client && npm test && npm run typecheck && npm run build`. Then, from the repo root, run `git grep -n -i -E "maplibre|react-map-gl|openfreemap" -- client ':!client/package-lock.json'`. Expected: PASS, and the grep prints nothing.
- [ ] **Step 5:** With the owner's keys in place locally on this branch (G2 Step 2), record check 4: the referrer entry that lets `http://localhost:5173` load the map. Then take screenshots at 390 and 1280 px: Explore, Plan with a route, Itinerary, and each with the browser key removed. Each map screenshot shows the Google logo and terms link.
- [ ] **Step 6: Check 5.** With the dev server and the owner's key, open the Explore map and run in the browser console: `[Object.keys(localStorage), Object.keys(sessionStorage), await indexedDB.databases()]`. Record the result in the PR. If any entry appears that the app did not write, stop and ask the owner: it conflicts with the storage rule. Commit `feat(client): draw maps with the google maps javascript api`.

### Task G10: "Open in Google Maps" links

**Files:**
- Modify: `client/src/lib/exportTrip.ts`, `client/src/components/ExportMenu.tsx`, `client/src/pages/Itinerary.tsx`, `client/__tests__/exportTrip.test.ts`, `client/__tests__/ExportMenu.test.tsx`.

**Interfaces:**
- Consumes: `LatLon`, `useTripRoute`, `visitOrder`, `ExportMenu`'s `route?: TripRoute` prop (G8).
- Produces:
  ```ts
  buildGoogleMapsUrls(i: { start: LatLon; end: LatLon; days: LatLon[][] }): string[]
  ```

Link rule (decision P3):
- A trip of 3 parks or fewer makes one link: `origin` is the start, `destination` the end, and the parks are `waypoints`.
- Otherwise each day makes its own link. A day's stops are its parks. The link starts at the previous day's last park; day 1 starts at the start point. It ends at the day's last park, and the last day's link ends at the end point.
- A day with no parks makes no link. The exception is an empty last day: it makes one link from the previous day's last park to the end point.
- A day with more than 3 stops splits in two. The first link takes the first half of the day's parks, rounded up, and ends at the last of them. The second link starts there and takes the rest.
- A half that still has more than 3 waypoints splits in two the same way. Only a day of 8 or more parks can reach this.

Format: `https://www.google.com/maps/dir/?api=1&origin=<lat>,<lon>&destination=<lat>,<lon>&waypoints=<lat>,<lon>%7C<lat>,<lon>&travelmode=driving`, with the `waypoints` parameter left out when there are none.

- [ ] **Step 1: Write failing tests.**
  - URLs, round trip, start `40,-111`, parks `37.2,-112.9` and `37.6,-112.2` in one day: exactly `https://www.google.com/maps/dir/?api=1&origin=40,-111&destination=40,-111&waypoints=37.2,-112.9%7C37.6,-112.2&travelmode=driving`.
  - 6 parks A–F over days `[A,B,C]`, `[D,E,F]`, one-way to end `E1`: 2 links. Link 1 origin is start, waypoints A and B, destination C. Link 2 origin is C, waypoints D, E and F, destination `E1`.
  - 6 parks in one day, round trip: 2 links. Link 1 origin is start, waypoints A and B, destination C. Link 2 origin is C, waypoints D, E and F, destination start.
  - 4 parks in one day, round trip: 2 links. Link 1 origin is start, waypoint A, destination B. Link 2 origin is B, waypoints C and D, destination start.
  - Days `[A,B,C,D]`, `[]`, one-way to `E1`: 3 links. Link 1 is start to B through A. Link 2 is B to D through C. Link 3 is D to `E1` with no `waypoints` parameter.
  - 8 parks A–H in one day, round trip: 3 links. Link 1 is start to D through A, B and C. Link 2 is D to F through E. Link 3 is F to start through G and H.
  - 25 parks over 8 days: every URL is at most 2,048 characters and has at most 3 waypoints.
  - `ExportMenu`: "Open in Google Maps" shows only when `route` is given, so it is hidden offline and while the route loads. "Download GPX" is unaffected.
- [ ] **Step 2:** Run `cd client && npm test -- exportTrip ExportMenu`. Expected: FAIL.
- [ ] **Step 3:** Implement. Park coordinates come from NPS; start and end come from the live route that `Itinerary` passes.
- [ ] **Step 4:** Run `cd client && npm test && npm run typecheck`. Expected: PASS. Screenshots of the export menu at 390 and 1280 px. Commit `feat(client): open the trip in google maps`.

### Task G11: Terms of Use and Privacy Policy pages

Blocked until the owner supplies the text (decision S5). Google's Places policies require both pages to incorporate Google's terms.

**Files:**
- Create: `client/src/pages/Terms.tsx`, `client/src/pages/Privacy.tsx`, `client/src/components/LegalLinks.tsx`, `client/__tests__/Legal.integration.tsx`.
- Modify: `client/src/App.tsx` (routes `/terms` and `/privacy`, and `LegalLinks` in the layout).

**Interfaces:** Produces the routes `/terms` and `/privacy`.

- [ ] **Step 1: Write failing tests.** `/terms` renders a "Terms of Use" heading and a link to `https://cloud.google.com/maps-platform/terms`. `/privacy` renders a "Privacy Policy" heading and a link to `https://policies.google.com/privacy`. `LegalLinks` shows "Terms" and "Privacy" links on the home route.
- [ ] **Step 2:** Run `cd client && npm test -- Legal`. Expected: FAIL.
- [ ] **Step 3:** Implement the pages with the owner's text. Each page is its own component with its own CSS module.
- [ ] **Step 4:** Run `cd client && npm test && npm run typecheck`. Expected: PASS. Screenshots at 390 and 1280 px. Commit `feat(client): add terms of use and privacy policy pages`.

### Task G12: README, environment docs and final sweep

**Files:** Modify `README.md`, `server/env.example`, `client/.env.example` (both already list their keys; verify).

- [ ] **Step 1:** In `README.md`: Tech table replaces MapLibre with the Maps JavaScript API; Data row replaces OSRM and Geoapify with Google Maps Platform; the prerequisites line asks for a Google Cloud billing account and the two keys; the environment table lists `GOOGLE_MAPS_SERVER_KEY`, `VITE_GOOGLE_MAPS_BROWSER_KEY` and `VITE_GOOGLE_MAPS_MAP_ID`; the "No Google APIs" bullet is replaced by a line on the two keys and the stored-data rule; Credits drop OpenStreetMap, OpenFreeMap, OSRM and Geoapify and credit Google Maps Platform; add links to `/terms` and `/privacy`.
- [ ] **Step 2: Sweep.** Run `git grep -n -i -E "geoapify|osrm|maplibre|openfreemap|react-map-gl|openstreetmap|no google apis" -- . ':!docs/decisions' ':!docs/audits' ':!docs/design' ':!docs/superpowers' ':!docs/plans' ':!*package-lock.json'` from the repo root. Expected: nothing.
- [ ] **Step 3: Whole-repo check.** Run `npm run lint`, then `npm test` and `npm run typecheck` in `client/` and `server/`. Expected: all pass with no keys set.
- [ ] **Step 4: Owner smoke test** (the owner runs it with real keys): plan a 3-park round trip; save it; reopen it and see the route; in the browser network panel, `/api/trips/<id>/route` shows `Cache-Control: no-store`; then run `mongosh "$MONGODB_URI" --eval 'db.trips.findOne({}, { route: 1 })'` and confirm `route` holds only the five fields. Switch the browser offline and reopen the trip: the parks list and "Map and drive times need a connection" show.
- [ ] **Step 5:** Commit `docs: update readme for google maps platform`.

## Hand-offs to the accounts plan

- **Task 1 (already merged; for the record):** this plan removes `geoapifyApiKey` and `osrmUrl` from `Config` and adds `googleMapsServerKey`. Task 7 adds its own `Config` fields on top.
- **Task 4:** `MAX_PLAN_PARKS` and the 26-park test already exist after G5. `TripBody.route` is `StoredRoute`, and route validation starts from `validateStoredRoute`.
- **Task 5:** every Google call already sends `timeout: 8000`, and no throttle remains, so its throttle-cap test does not apply.
- **Task 7:** the rate limits apply to `/api/geocode*` and `/api/plan`. `GET /api/trips/:tripId/route` also gets its own limit of 20 per user per minute, like `/api/plan` (decision P4). Its mount order step 2 becomes `express.json()` with the default limit, because G5 drops the 5 MB limit.
- **Task 8:** `getTripById` becomes `getTripById(tripId, viewerId)`. Task 8 also updates `TripRouteService` and `TripRouteController`: the controller passes `res.locals.user.userId`, and the route endpoint follows the same rule as `GET /api/trips/:tripId` (any signed-in user).
- **Task 13:** clusters are drawn on the Google map with `AdvancedMarker`.
- **Task 16:** the API doc lists `GET /api/geocode`, `/api/geocode/place`, `/api/geocode/reverse` and `GET /api/trips/:tripId/route` as G4 and G6 leave them.

## Decisions

The owner approved these on 2026-12-06, in their words: "Approve as recommended".

- **S1, MapLibre on any screen:** no. Every map is a Google map.
- **S2, budget:** a hard budget of $5 per month and no per-day quota check. Amended 2026-12-07, in the owner's words: "No need to check the daily quotas. I've set a hard budget for $5 per month". A Cloud Billing budget alerts and does not itself stop spending ([Google Cloud budgets](https://docs.cloud.google.com/billing/docs/how-to/budgets)). The owner says free-trial accounts cannot set quotas, so set per-day quotas if the account is upgraded.
- **S3, host:** undecided. Until the host is chosen, the server key has only its API restriction and no IP restriction.
- **S4, Google's visit order and dates in a trip:** accepted. A trip stores them as `days`.
- **S5, Terms of Use and Privacy Policy text:** the owner writes it. G11 waits for it.
- **S6, GPX:** stops only, with no route line.
- **P2, `GOOGLE_MAPS_SERVER_KEY`:** optional at startup. Without it, Google calls answer 503.
- **P3, "Open in Google Maps" links:** follow the spec: a day with more than 3 stops splits in two (G10's link rule).
- **P4, rate limit on `GET /api/trips/:tripId/route`:** its own limit, 20 per user per minute like `/api/plan`. It lands with accounts plan Task 7's rate limits, not in a Google task.
- **P5, obsolete place ID:** showing the parks without a map is enough.
- **P6, screenshots with Google map tiles:** may be committed while the repo is private.
- **P7, My trips cards:** no miles, and no Routes call per card.
- **P8, G0's rule line:** keeps "Trips store Google place IDs and no other Google content."
- **Spec deviations:** `polylineEncoding: 'GEO_JSON_LINESTRING'`, and reopening a trip of 11 to 25 parks billing as Compute Routes Pro, are accepted.

TL;DR: 13 tasks. G0 (rule gate PR), G1 (decisions and finish-plan docs) and G2 (owner setup and live checks) come first and run independently. Then the server chain G3 to G6 and the client chain G7 to G10 (G7 first), with G11 (legal pages) on its own and G12 (README and sweep) last.
