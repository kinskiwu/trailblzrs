# Finish Trailblzrs: design

## Intent

Trailblzrs plans road trips to US National Parks: pick parks and dates, see the weather, save an itinerary. The goal is a finished, installable app that works well on iPhone and Android, with a modern minimalist look. Parks often have no cell signal, so a saved itinerary must open offline.

## Goals

1. Weather that helps decide: rain chance, a "feels like" temperature and a day rating ("Great day", "Okay day", "Rough day") for each stop, plus editing a saved trip (API and UI).
2. Make export work on a phone.
3. Ship as a Progressive Web App: installable from the home screen, saved trips readable offline.
4. Revamp the CSS: phone first, modern minimalist, accessible.
5. Convert client and server to TypeScript.
6. A minivan road-trip planner: start point, round trip or one-way, one or more parks ordered for the least driving, spread across as many days as the route needs (at most 14; a longer route is shown but cannot be used until a park is removed or the drive limit raised) under a daily drive limit, a fuel estimate, a route map, NPS park alerts, and weather swap suggestions.
7. Build test-first, with tests aimed where a bug would cost the most.

## Non-goals

- User accounts or login. Trips stay addressed by their UUID link.
- A second map, routing or place-search provider next to Google. Google's terms bar mixing them (see "Google Maps Platform").
- Turn-by-turn navigation. "Open in Google Maps" hands navigation to Google's own app.
- Hotels or overnight stops. No free hotel API with good coverage.
- Native iOS or Android apps.
- A UI framework migration (Tailwind, CSS-in-JS, component library). See "Styling" under Approaches considered.
- Chasing a coverage percentage.

## Anti-goals

- An app that looks good on desktop but is cramped or has tiny tap targets on a phone.
- An offline mode that shows a stale or broken trip without saying so.
- One NWS outage making trip creation fail.

## Constraints

- The NWS forecast covers about 7 days. The date picker already caps start dates at today + 7; keep it. A planned trip may run past the forecast window; those days show "Forecast available within 7 days of your visit".
- NWS `/forecast` periods no longer contain `relativeHumidity` (checked 2026-12-06). Humidity comes from the grid endpoint: `points.properties.forecastGridData`, then `properties.relativeHumidity.values`, an hourly series of `{ validTime: "<ISO>/PT1H", value }`.
- `/forecast` periods also carry `probabilityOfPrecipitation.value` and `icon`, at no extra request cost.
- Stack stays React 19 + Vite 6 + plain CSS on the client, Express 4 + Mongoose 8 on the server. Component styles are CSS Modules, which Vite supports with no plugin.
- Client server data goes through TanStack Query with an in-memory cache. No query-cache persister: persisters write to browser storage. Offline trips come from the service worker's cache (Phase 4).
- Existing integration tests and the CI workflow (`.github/workflows/integration_tests.yml`) must keep passing.
- Maps, place search, reverse lookup and routing all come from Google Maps Platform, with a billing account and two restricted API keys. "Google Maps Platform" below holds the design.
- Google content is stored only as its terms allow: place IDs, never route geometry, labels or coordinates. No test or CI job calls a Google API.

## Current state, relevant parts

- `TripsController.createTrip` holds all trip-building logic inline, and fetches forecasts one park at a time. Any forecast error fails the whole request.
- No `PUT /api/trips/:tripId`. `TripsService.createTrip` already upserts by `tripId`, so an update can reuse it.
- Server and client both require at least 5 parks per trip (`tripsController.createTrip`, `Parks.jsx`). This design drops the minimum to 1: a road trip can be one park.
- Parks sort by name or by most activities today.
- `TripDraftProvider` keeps `currentTripId` in memory only. Refreshing `/trips/<id>` keeps the trip (the route is `/trips/:tripId?`), but bare `/trips` loses it, and there is no list of past trips.
- Both Jest configs and the CI workflow match only `.js` and `.jsx` test files.
- Server Jest runs natively as ESM (`--experimental-vm-modules`) and its tests mock with `jest.unstable_mockModule` plus dynamic `import()` (`server/__tests__/setup.js`).
- `ExportButton` is a stub with no handler.
- Root `package.json` `start:server` points at `dist/index.js`, which nothing builds.

## Approaches considered

PWA:

1. **`vite-plugin-pwa`** (chosen). Generates manifest and service worker (Workbox) from Vite config; one dev dependency; handles precache and update prompts.
2. Hand-written manifest and service worker. No dependency, but cache invalidation is ours to get right, and stale-cache bugs are the classic failure.
3. Manifest only. Installable, but no offline: fails at the trailhead.

Export:

1. **GPX stops file, `.ics` calendar file, the trip link through the Web Share API, and an "Open in Google Maps" link** (chosen). GPX is the common format for navigation apps, and it lists the parks in visit order. On phones, `navigator.share` opens the native share sheet with the trip link. The Google Maps link carries the route itself; Google's terms bar writing the route into a file.
2. Spreadsheet export (CSV). Not chosen: on the road a route and a calendar entry are what get used.

Maps, routing and place search:

1. **Google Maps Platform for all of it** (chosen). The owner chose it. Google's terms bar its geocoding, places and routing content next to a non-Google map, so the map moves too.
2. Keep Geoapify, OSRM and MapLibre with OpenFreeMap. Not chosen: the owner's decision.
3. Google routing and place search with MapLibre. Not allowed: Service Specific Terms 15.2 and 20.2.
4. Place autocomplete in the browser through the Maps JavaScript API. Not chosen: it needs the Places API on the browser key. A server proxy keeps one key per surface and one stubbable seam.

Styling:

1. **CSS Modules over plain CSS and design tokens** (chosen). Each component gets a co-located `<Name>.module.css`. Vite treats any file ending in `.module.css` as a CSS module with no plugin or dependency (vite.dev/guide/features#css-modules). Class names are scoped per file, which removes collisions between files. Rules stay plain CSS, so DevTools shows them as written, and dev sourcemaps point at the source file. There is no runtime cost. Colours, spacing, type, radius and shadow come from the `tokens.css` custom properties, and dark mode overrides those tokens under `prefers-color-scheme`. Plain CSS is the format agents write most reliably, and Stylelint catches unknown tokens and stray hex colours.
2. Tailwind CSS v4. Used by about half of the State of CSS 2026 respondents who answered its styling-tools question (2026.stateofcss.com/en-US/other-tools), and its `@theme` config is CSS-first. Not chosen: the tokens already exist as CSS custom properties, the sketch's frosted pills and photo gradients need many arbitrary values, and long utility strings in JSX are harder to review than named classes.
3. Runtime CSS-in-JS (styled-components, Emotion). Not chosen: styled-components entered maintenance mode in March 2025 and its maintainer advises against CSS-in-JS for new projects (opencollective.com/styled-components/updates/thank-you); styles are built at runtime in the browser.
4. Zero-runtime CSS-in-JS (vanilla-extract, Panda CSS, StyleX). Not chosen: each adds a build plugin and TypeScript-authored styles for little gain over CSS Modules, and each is used by 3% or fewer of State of CSS 2026 respondents.
5. Global plain CSS, as today. Not chosen: one shared namespace across every screen makes a rule's reach hard to know and dead rules hard to delete.

Known costs of CSS Modules, and how this project handles them:
- Hashed class names in DevTools: readable names in dev via `css.modules.generateScopedName`.
- Kebab-case classes are awkward as `styles['park-card']`: `css.modules.localsConvention: 'camelCaseOnly'` exposes them as `styles.parkCard`.
- A mistyped `styles.x` is `undefined`, with no error: screens are checked against the sketch in Task 20's screenshot step.
- Unused classes are not removed automatically: delete a class with the markup that used it.
- A parent cannot style a child's internals: pass a `className` prop.

UI/UX skill: `ui-ux-pro-max` (github.com/nextlevelbuilder/ui-ux-pro-max-skill), chosen by the owner as the most popular dedicated UI/UX skill. It is required for all UI work. The owner installs it before the CSS phase.

TypeScript:

1. **Convert first, as phase 0, with `strict` on** (chosen). All later work is written in TypeScript once; types for `Park`, `Trip`, `Forecast` and the API envelope are shared before features build on them.
2. Incremental (`allowJs`, convert files as touched). Smaller first step, but new features get written against untyped neighbours, and the mixed state can linger.
3. Convert at the end. Every new feature is written twice.

Client state:

1. **TanStack Query for server data, URL search params for filters, one small provider for the trip draft** (chosen). Over 90 percent of shared state is server data: parks, forecasts, alerts, vehicles, routes, trips. Query gives request dedupe, caching with per-query `staleTime`, cancellation, and loading and error state per request, which the hand-built contexts lack (they double-fetch on page change and re-request a failed trip in a loop). One runtime dependency, about 13.5 kB gzip.
2. SWR. About 8 kB smaller, but no query cancellation or stale-time configuration, both needed for search as you type and long-lived vehicle menus.
3. Redux Toolkit with RTK Query. Needs a Redux store and slices the app does not otherwise have.
4. React Router loaders and actions. Needs a move from `<BrowserRouter>` to `createBrowserRouter`, and does not cover fetches outside navigation (vehicle menus, place search).
5. React 19 `use` with Suspense. Promises must be cached outside render, which means writing the cache by hand again.
6. Zustand, Jotai, Valtio, XState. Client-only state is about six fields; a provider covers it. Zustand is the upgrade if the draft grows.
7. nuqs for typed URL params. Four or five params do not justify it over `useSearchParams`.

Hosting:

1. **One Express server serves the built client and the API from one origin** (chosen). In production Express serves `client/dist` with an SPA fallback for non-`/api` routes. One deploy, no CORS in production. Picking a host is out of scope.
2. Split static host plus separate API. Two deploys and a cross-origin setup.

## Testing strategy

Test-first (red, green, refactor) for every behaviour change. Tests go where a bug would hurt and where the test is cheap to keep:

- **Write tests for:** pure logic (`buildTripDetails`, humidity averaging, forecast parsing, `feelsLikeF`, `rateDay`, `toGpx`, `toIcs`, request validation); API contracts through supertest (status codes and body shape for POST, PUT, GET trips); one client flow per user goal (create a trip, edit a trip) with Testing Library.
- **Mock at the edge:** new tests stub NPS and NWS HTTP calls with recorded fixtures, so they are fast and do not flake on the real APIs. Existing integration tests that hit real services stay as they are. Google calls are always stubbed, with hand-written fixtures that use invented coordinates; no recorded Google response is committed.
- **Do not write tests for:** CSS, styling, snapshot output, PWA config, thin components that only render props, or type-level checks that `tsc` already covers.
- **Type checking is a test:** `tsc --noEmit` runs in CI for client and server.

## Design

Work happens in six phases, in this order. Each phase ends green in CI.

### Phase 0: TypeScript conversion

- Client: rename `.jsx` to `.tsx` and `.js` to `.ts`; add `tsconfig.json` (`strict: true`); Vite handles TypeScript natively. Jest keeps running through Babel with `@babel/preset-typescript` added.
- Server: convert `src` to `.ts`; `tsx` runs it in dev, `tsc` builds to `dist/` for `start` (which also fixes the root `start:server` script). Jest stays native ESM and uses `ts-jest` in ESM mode, so `jest.unstable_mockModule` and dynamic `import()` in the existing tests keep working (builder's call, chosen over Babel, whose CommonJS output breaks ESM mocking).
- Update `testMatch` in both Jest configs and in `.github/workflows/integration_tests.yml` to include `.ts` and `.tsx`, or the renamed tests are silently skipped.
- Shared domain types (`Park`, `ParkSelection`, `Forecast`, `TripDay`, `Trip`, `ApiResponse<T>`) live in one file per side; the server's types are the source of truth and the client mirrors them.
- Mongoose models typed through schema inference.
- `tsc --noEmit` added to both CI jobs. ESLint switches to `typescript-eslint`.
- No behaviour change in this phase: the existing test suites must pass unchanged, apart from file extensions.

### Phase 1: Backend completeness

- Move trip building out of the controller into one function, `buildTripDetails(parkSelections)`, used by both create and update.
- Fetch forecasts in parallel (`Promise.allSettled`). A failed forecast stores `null` values for that park and the trip still saves.
- `ForecastService` returns `{ high, low, weather, windSpeed, humidity, precipitationChance, icon }`. Days match on the park's local date: the first 10 characters of a period's `startTime`, which NWS gives with the local offset. The existing code converts to UTC first, so evening periods in western time zones land on the next day; this fixes that. Humidity is the rounded mean of the grid's hourly values whose `validTime` start, shifted by that same local offset, falls on the visit date.
- Add `humidity`, `precipitationChance`, `icon` to `tripSchema.forecastDetails`.
- Add `PUT /api/trips/:tripId`: same body and validation as POST, 404 when the trip does not exist, 200 with `{ tripId }` on success. Rebuilds forecasts for the new selection.
- Validate `parkSelections` at the boundary: at least one item; each `parkId` a non-empty string, each `visitDate` `YYYY-MM-DD`. Return 400 with details otherwise.
- PUT accepts any valid date. Dates NWS cannot forecast (past, or beyond about 7 days) store `null` forecast values; the itinerary shows "Forecast available within 7 days of your visit". New dates picked in the edit UI keep the today + 7 cap. (Builder's call: an old trip stays editable rather than being locked.)
- Integration tests for PUT (success, 404, 400) and for the humidity field.

### Phase 2: Trip editing and persistence (client)

- Trip reads and writes go through query hooks (`useTrip`, `useTripList`, `useSaveTrip`); saving invalidates the trip list.
- All trip data and settings live in MongoDB; the client never uses `localStorage`, `sessionStorage` or IndexedDB (owner's decision). Bare `/trips` lists trips from `GET /api/trips`.
- "Edit trip" loads the trip's selections, route and vehicle into the trip draft and returns to the parks page in edit mode; saving calls PUT instead of POST. A failed save leaves the draft as it was.
- Itinerary shows high and low, feels like, rain chance, the day rating and the NWS icon; humidity and wind sit under "Details". A park with a `null` forecast shows "Forecast available within 7 days of your visit".
- The parks list sorts by name or by most activities.

### Phase 3: Export

- Replace the stub with an export menu: "Share trip" (Web Share API with the trip link, else copy the link), "Download GPX" (the parks as waypoints in visit order, with no track), "Add to calendar" (`.ics`, one all-day event per day) and "Open in Google Maps" (see "Google Maps Platform").
- Pure functions `toGpx(stops)`, `toIcs(tripDetails)` and `buildGoogleMapsUrls(...)` with unit tests.

### Phase 4: PWA

- Add `vite-plugin-pwa`. Manifest: name, short name, theme colour, `display: standalone`, icons 192, 512 and maskable 512, plus `apple-touch-icon` and iOS meta tags in `index.html`.
- Precache the app shell, with SPA navigation fallback to `index.html`. Runtime caching: NPS park images CacheFirst with an entry cap; trip API responses NetworkFirst. After the trip list loads online, the app fetches each listed trip once so it is cached for offline reading. Offline, the itinerary says it is showing the last copy loaded on this device.
- Update prompt when a new version is deployed.
- Trip queries, the parks query and the save mutation use `networkMode: 'offlineFirst'`, so an offline request still reaches the service worker instead of pausing. The trip and parks queries set `retry: false`, so a failed request shows its error once instead of retrying or pausing on "Loading...".

### Phase 5: CSS revamp (requires `ui-ux-pro-max`)

- Design tokens as CSS custom properties: colour, spacing scale, type scale, radius, shadow. One neutral palette with one nature-toned accent; light and dark via `prefers-color-scheme`.
- Each component and page styles itself in a co-located `<Name>.module.css` (Task 11 adds the first three) that takes colours, spacing, type, radius and shadow from tokens through `var()`; one-off values such as photo gradients, blur and card heights may be literal. Global rules live only in `styles/tokens.css` and `styles/base.css`.
- `base.css` sits in `@layer base`, so any component rule beats the reset without a specificity fight.
- Stylelint (`stylelint-config-standard`) lints all client CSS in `npm run lint`: `color-no-hex` everywhere except `tokens.css`, and `no-unknown-custom-properties` with `tokens.css` as a reference file, so a mistyped token fails lint.
- In dev, CSS sourcemaps are on and class names are readable.
- Mobile first, single column below 640px; bottom action bar for "Create trip" on phones; safe-area insets (`env(safe-area-inset-*)`) for notched iPhones.
- Tap targets at least 44 by 44 px; visible focus states; colour contrast at WCAG AA.
- Replace emoji icons with inline SVG icons.
- Dates use the native `<input type="date">`; no date-picker library.
- The approved sketch is `docs/design/ui-sketch.html`. The owner settled its six data gaps in issue #33 (`docs/decisions/2026-12-06-sketch-gaps.md`): no "Sunny this week" chip or Explore weather; picked-park photos in the trip tray come from `useParksByIds`; the map stays as built and there is no "Near me"; no heart on the hero card; My trips cards show the trip's date range instead of a name, with a car pill from the vehicle stored on the trip; the greeting is "Where to?".
- Close with an accessibility and UX audit against the result.

### Plan phases

The plan (`docs/superpowers/plans/2026-12-06-finish-trailblzrs.md`) has seven phases and holds the task detail. Plan Phase 2, the road-trip planner, serves goal 6 and has no phase above. It covers park alerts, routing and geocoding, and the day planner. It also covers the planner screen, trip map, itinerary extras, car lookup and explore map.

| This spec | Plan |
| --- | --- |
| Phases 0 and 1 | Phases 0 and 1 |
| none | Phase 2: Road trip planner |
| Phases 2 to 5 | Phases 3 to 6 |

### Small fixes along the way

- Remove the debug `console.log` in `TripsService.getTripById`.
- `README.md` describes the product: what it does, setup, design notes and roadmap.

## Google Maps Platform

The app uses Google Maps Platform for the map, place search, reverse lookup and routing. It replaces OpenFreeMap, Geoapify and OSRM. The owner chose it on 2026-12-06. Google's pages below were read on 2026-12-06: the Service Specific Terms (last modified 2026-11-24) and the Terms of Service (last modified 2026-08-26).

### Products

| Piece | Free stack today | Google product |
| --- | --- | --- |
| Map, markers, route line | MapLibre, `react-map-gl`, OpenFreeMap | Maps JavaScript API, through `@vis.gl/react-google-maps` |
| Place search | Geoapify `autocomplete` | Places API (New): Autocomplete, then Place Details |
| Reverse lookup | Geoapify `reverse` | Geocoding API, `maps/api/geocode/json` |
| Route, visit order, drive times | OSRM `/trip` | Routes API `computeRoutes` with `optimizeWaypointOrder` |

- **Routing.** `POST https://routes.googleapis.com/directions/v2:computeRoutes` needs the `X-Goog-FieldMask` header; without it the call errors (developers.google.com/maps/documentation/routes/choose_fields). The mask is `routes.legs.duration,routes.legs.distanceMeters,routes.polyline.geoJsonLinestring,routes.optimizedIntermediateWaypointIndex`.
- **Waypoint order.** The parks are `intermediates`. `optimizeWaypointOrder: true` reorders them, and the response lists the new order in `optimizedIntermediateWaypointIndex`, which the mask must include (developers.google.com/maps/documentation/routes/opt-way). A round trip sends the start as both `origin` and `destination`. A one-way trip sends the end as `destination`.
- **Limits.** A request holds at most 25 intermediates, so `POST /api/plan` returns 400 above 25 parks (developers.google.com/maps/documentation/routes/usage-and-billing). Use `routingPreference: TRAFFIC_UNAWARE`: `TRAFFIC_AWARE_OPTIMAL` cannot combine with optimization, and traffic-aware routing bills at a higher tier.
- **Response mapping.** `OptimizedRoute` keeps its shape. `order` comes from `optimizedIntermediateWaypointIndex`, `legs` from `routes[0].legs[]` (`duration` is a string such as `"1234s"`), and `geometry` from `polyline.geoJsonLinestring`. `planDays` and `tripPlanner` stay as they are.
- **Directions API.** It is legacy, and since October 2026 new projects cannot enable it (developers.google.com/maps/documentation/directions/overview). Routes API is the only choice.
- **Place search.** The server calls `POST https://places.googleapis.com/v1/places:autocomplete` with `includedRegionCodes: ["us"]` and a `sessionToken` (a UUID v4 from the client). A selection calls `GET https://places.googleapis.com/v1/places/{placeId}` with the mask `id,location,formattedAddress`, which ends the session and returns the coordinates. The call needs a mask (developers.google.com/maps/documentation/places/web-service/place-details). Search starts at 3 characters, as today.
- **Reverse lookup.** Geocoding API v3 stays. Geocoding API v4 appears to be in Preview, so it is not used (developers.google.com/maps/documentation/geocoding/start-v4).
- **Map library.** `@vis.gl/react-google-maps` 1.10.2 supports React 19 (npm registry). Its README says it is not a Google Maps Platform Core Service, so it has no Google SLA (github.com/visgl/react-google-maps). `AdvancedMarker` needs a Map ID (developers.google.com/maps/documentation/javascript/advanced-markers/overview). The `Polyline` component draws the route from `[lng, lat]` points.

### Terms that shape the design

| Rule | Source | Effect |
| --- | --- | --- |
| Geocoding, Places and Routes content may be used with no map. | Service Specific Terms 6.1, 15.1, 20.1 | A search list needs no map. |
| That content must not be used with a non-Google map. | Terms 6.2, 15.2, 20.2 | A Google result never appears on MapLibre. |
| The Core Services must not be used "with or near a non-Google Map in a Customer Application". | Terms of Service 3.2.3(e) | The whole app uses Google maps, including the Explore map. MapLibre leaves every screen. |
| Place IDs may be cached. | Service Specific Terms A.3 | Trips store place IDs. |
| Latitude and longitude may be cached for 30 consecutive days, then deleted. | Terms 6.3.1, 15.3, 20.3 | Trips store no coordinates from Google. |
| No other caching, scraping or storing; no copying of names and addresses. | Terms of Service 3.2.3(a) and (b); Places policies | No Google route, label or address is stored or cached. |
| No exporting or creating content from Google content. | Terms of Service 3.2.3(a) and (c) | The GPX file holds no Google route. |
| Attribution must show and stay unaltered. | Terms of Service 3.2.2(b); Places policies | The map keeps its logo. A search list shows Google attribution. |
| Apps using the Places API need public Terms of Use and a Privacy Policy that incorporate Google's. | Places policies | The app adds both pages. |

Sources: cloud.google.com/maps-platform/terms/maps-service-terms, cloud.google.com/maps-platform/terms, developers.google.com/maps/documentation/places/web-service/policies. The Service Specific Terms 6.3.2 lets an app keep geocoded coordinates and addresses indefinitely, but only per end user and not in place of another call. Trips have no accounts, so the app does not rely on it.

Place IDs stay valid but Google advises refreshing any older than 12 months. An `INVALID_REQUEST` or `NOT_FOUND` answer can mean an obsolete ID (developers.google.com/maps/documentation/places/web-service/place-id).

### What a trip stores

| Stored in MongoDB | Never stored |
| --- | --- |
| `parkId` and `visitDate` per stop; NPS coordinates | Coordinates and labels of the start and end |
| `startPlaceId`, `endPlaceId`, `roundTrip`, `maxDriveHours` | Route `geometry` |
| `days`: `date` and `parkIds` | `driveMinutes`, `distanceMiles`, `longDrive` |
| The vehicle settings | Autocomplete and Place Details answers |

- Planning is unchanged for the user. `POST /api/plan` returns the live route, and "Use this plan" saves only the stored fields.
- `GET /api/trips/:tripId/route` rebuilds the route when a trip opens online. It sends the stored visit order to `computeRoutes` with no optimization, uses `placeId` waypoints for the start and end, and reads their labels with Place Details. Without optimization the call bills as Compute Routes Essentials.
- The route answer is never written to MongoDB, never cached by the server, and never cached by the service worker. The client holds it only in the in-memory query cache.
- The 24 hour search cache in `GeocodingService` is deleted. Its entries held place names and addresses for all users, which the terms do not allow.
- Offline, a saved trip still opens from its cached copy. The map, the route and the drive times need a connection. The offline note reads "Map and drive times need a connection", and the park list stays.

### Keys and security

| Key | Used by | Restrictions |
| --- | --- | --- |
| `GOOGLE_MAPS_SERVER_KEY`, in the server environment file | Places API (New), Geocoding API, Routes API | API restriction to those three. IP restriction when the host has a fixed outbound address; Google does not support internal addresses or `localhost` |
| `VITE_GOOGLE_MAPS_BROWSER_KEY`, in the client environment | Maps JavaScript API | HTTP referrer restriction to the app's origins; API restriction to Maps JavaScript API only |

`VITE_GOOGLE_MAPS_MAP_ID` holds the Map ID, which is not secret. Restriction rules are on developers.google.com/maps/api-security-best-practices.

- The browser key reaches the browser by design. Its two restrictions are the protection.
- The server key travels in the `X-Goog-Api-Key` header for Places and Routes. Geocoding v3 takes `key` as a query parameter, so `GeocodingService` strips URLs from errors, as it does for Geoapify today.
- No log line, error message or test fixture holds either key. A test asserts that a thrown error never contains the key.
- A missing browser key shows "Map unavailable" in place of the map. CI and the tests need no key.
- `GEOAPIFY_API_KEY` and `OSRM_URL` are deleted from the services, `dotenvConfig` use, tests and the README environment list. The owner can revoke the Geoapify key.

### Cost and billing

A billing account is required, even for usage inside the free caps (developers.google.com/maps/billing-and-pricing/billing-overview). Since 2025-03-01 each SKU has a free monthly cap in place of the old $200 credit (developers.google.com/maps/billing-and-pricing/march-2025). Prices below are the first paid tier, per 1,000 events (developers.google.com/maps/billing-and-pricing/pricing).

| SKU | Used for | Free per month | After the cap |
| --- | --- | --- | --- |
| Autocomplete Requests | The first 12 requests of a session | 10,000 | $2.83 |
| Autocomplete Session Usage | Requests 13 and up in a session | unlimited | none |
| Place Details Essentials | Selecting a place; labels on trip open | 10,000 | $5.00 |
| Geocoding | Reverse lookup | 10,000 | $5.00 |
| Compute Routes Pro | Planning, because optimization bills at Pro | 5,000 | $10.00 |
| Compute Routes Essentials | Reopening a saved trip | 10,000 | $5.00 |
| Dynamic Maps | One per map load | 10,000 | $7.00 |

Each free cap is per SKU and resets on the 1st of the month (Pacific time). A session that ends in Place Details Essentials bills as above (developers.google.com/maps/documentation/places/web-service/session-pricing). A session that ends in Place Details IDs Only bills every request.

Estimate for 5 users and 20 plans each, so 100 plans a month. This is arithmetic from the table, not a Google figure.

- Search: 2 searches of up to 8 requests per plan is 1,600 requests, against 10,000 free.
- Routes: 100 optimized calls against 5,000, and 500 reopen calls against 10,000.
- Place Details: about 1,200 calls against 10,000.
- Map loads: about 1,000 against 10,000.
- Expected bill: $0.

Controls:

- A budget only alerts; it does not stop spending (developers.google.com/maps/billing-and-pricing/manage-costs).
- A hard cap is a lowered per-day quota on each API, set in the Cloud console Quotas page. A daily quota is the monthly free cap divided by 31: 322 for Essentials SKUs and 161 for Compute Routes Pro.
- Quotas apply to the project, not to a key.
- Google documents no automatic billing shutoff. Disabling billing is manual.
- The quotas matter most after a key leaks, because a budget alert does not stop the spending.

### Export

- **Share trip, calendar file.** Unchanged. The `.ics` file holds park names and dates, which are not Google content.
- **GPX.** `toGpx(stops)` writes one `<wpt>` per park in visit order from NPS coordinates, and no `<trk>`. The route line comes from Routes API, and the terms bar exporting it. "Download GPX" shows for any trip with stops.
- **Open in Google Maps.** `buildGoogleMapsUrls` makes `https://www.google.com/maps/dir/?api=1&origin=<lat,lng>&destination=<lat,lng>&waypoints=<lat,lng>%7C<lat,lng>&travelmode=driving`. The link needs no key and costs nothing (developers.google.com/maps/documentation/urls/get-started).
- **Limits.** A link holds at most 3 waypoints on a mobile browser and 9 elsewhere, and at most 2,048 characters. The app uses 3. A trip that fits makes one whole-trip link. A longer trip makes one link per day, and a day with more than 3 stops splits in two. A day's link starts at the previous day's last stop; day 1 starts at the start point.
- **Source of coordinates.** Parks use NPS coordinates. The start and end come from the live route answer, so the links are hidden offline and while the route loads.

### Impact on code and tests

The services keep taking their dependencies through the constructor, with the real client and key as defaults. Routers build the real instances, as in `server/src/routes/planRouter.ts`.

- `RoutingService(apiClient: Pick<typeof axios, 'post'>, apiKey)`. `optimize(points, { roundTrip })` keeps its signature. A new `directions(stops)` serves trip reopening.
- `GeocodingService(apiClient: Pick<typeof axios, 'get' | 'post'>, apiKey)`. `search(query, sessionToken)` returns `PlaceSuggestion[]`, `resolve(placeId, sessionToken)` returns a `Place`, and `reverse(lat, lon)` keeps its shape.
- `Place` gains `placeId`. New types: `PlaceSuggestion { placeId, label }` and a stored route without coordinates, beside the live `TripRoute`.
- New endpoints: `GET /api/geocode/place` and `GET /api/trips/:tripId/route`. `GET /api/geocode` takes `sessionToken` and returns suggestions.
- `createThrottle` goes when no caller is left; Routes API allows 3,000 queries a minute. `lru-cache` stays, because `vehicleService` uses it.
- Server tests: new fixtures replace `osrmTrip.json`, `geoapifyAutocomplete.json` and `geoapifyReverse.json`. Tests cover the Routes request body and mask, order mapping, the 25-park limit, session token passing, the key never appearing in an error, and a 503 on an unusable route.
- Client tests: the `react-map-gl/maplibre` mocks in `ParksMap.integration.tsx` and `MapMarker.test.tsx` become `@vis.gl/react-google-maps` mocks. `StartPointPicker` tests cover suggestion, then resolve. `exportTrip` tests cover GPX without a track and the URL builder.
- Client files that change: `TripMap.tsx`, `ParksMap.tsx`, `MapMarker.tsx`, `StartPointPicker.tsx`, `TripRouteMap.tsx`, `lib/exportTrip.ts`, `ExportMenu.tsx`, `queries/plan.ts`, `api/PlanApi.ts` and `package.json` (`maplibre-gl` and `react-map-gl` out).
- The service worker must not cache `/api/geocode*`, `/api/plan` or `/api/trips/*/route`.

### Plan changes

The plan keeps its merged task history. A docs-only PR rewrites these parts of `docs/superpowers/plans/2026-12-06-finish-trailblzrs.md` before any code:

| Plan part | Change |
| --- | --- |
| Tech Stack line and Global Constraints, "External services" bullet | Google Maps Platform replaces OpenFreeMap, OSRM and Geoapify |
| Review Focus 5 | "Google's routing call fails or the daily quota is used up" |
| Phase 2 intro, including the service picks | Google products, two keys, no throttle |
| Task 8 | Rewritten for Routes, Places and Geocoding; fixtures, throttle and env lines change |
| Task 10 | Stored route shape, `/api/geocode/place`, `/api/trips/:tripId/route`, 25-park limit |
| Tasks 11 and 24 | Suggestion, resolve and session token in `StartPointPicker` and the query hooks |
| Tasks 12 and 23 | Google map, `AdvancedMarker`, `Polyline`; the offline outline loses its route line |
| Task 15 | Editing restores a route fetched fresh, not stored |
| Tasks 16 and 17 | GPX without a track; "Open in Google Maps" |
| Task 18 | Service worker excludes the three Google-backed endpoints |
| Tasks 20 and 21 | Map styling through the Map ID; README credits and the two legal pages |

Implementation then runs as new tasks, in this order:

1. Owner setup: billing account, budget, per-day quotas, two keys, a Map ID.
2. Server: `RoutingService`, `GeocodingService`, new endpoints, stored route shape.
3. Client map: Google map components, `StartPointPicker`, query hooks.
4. Export: GPX stops file and the Google Maps links.
5. Service worker exclusions, Terms of Use and Privacy Policy pages, README credits.

Decision records to add in `docs/decisions/`:

- `2026-12-06-google-maps-platform.md`: the owner's choice. It replaces the former non-goal "Any Google API" in this spec and the plan's "no Google APIs" constraint.
- `2026-12-06-google-content-not-stored.md`: trips store place IDs only, and the route is rebuilt on open.
- `2026-12-06-gpx-stops-only.md`: the GPX file has no track.

No existing record is superseded. `sketch-gaps.md` item 3 ("the map stays as Task 23 built it") keeps its intent; only the map library changes.

### Changes the owner must make to `CLAUDE.md`

This PR does not edit `CLAUDE.md` or `AGENTS.md`. Both need these changes before implementation starts:

- The project rule "Use no Google APIs. API keys stay in the server's environment file and never reach the client or a log" becomes: Google Maps Platform is allowed; the server key stays in the server environment file; the restricted browser key is public by design; no key reaches a log.
- The Commands line about `NPS_API_KEY` stays true, because the new services take their key through the constructor and need none in tests.
- `README.md` line 140 ("No Google APIs") and its Credits line for OpenStreetMap change with the code.

### Open questions for the owner

1. Keep MapLibre for any screen? The advice is no: Terms of Service 3.2.3(e) says "in a Customer Application", not "on a screen".
2. What monthly spend cap and budget alert? The proposal is a $5 budget alert plus the per-day quotas above.
3. Which host? An IP-restricted server key needs a fixed outbound address. Without one, the key has only the API restriction.
4. The visit order and the dates come from Google's optimization, and a trip stores them. The terms list no clause for that. Accept it, or rebuild the order on every open?
5. Who writes the Terms of Use and Privacy Policy text? The Places policies require both.
6. Is a GPX file of stops only acceptable, with no route line?

### Not yet checked

- A live `computeRoutes` call with the same `origin` and `destination` for a round trip. Google's optimization example uses one, but states no rule.
- The axis order of `polyline.geoJsonLinestring`. RFC 7946 says `[lng, lat]`.
- The exact format of a `localhost` referrer in the browser key restriction.
- Whether the Maps JavaScript API itself writes to browser storage, which matters for the repo rule against `localStorage` in client code.

## Parked

Filtering by activity, helmet and rate limiting, structured logging, scheduled data refresh. Revisit after phase 5.

## Left to the builder

File layout for new helpers, icon set choice, exact palette values, and test fixture shape.

TL;DR: TypeScript first, then backend gaps, editing, export, PWA, and the CSS revamp last; test-first on logic and API contracts, each phase green in CI. Maps, search and routing all move to Google together, trips store place IDs only, and the GPX file drops the route line.
