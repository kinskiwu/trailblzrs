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
- Any Google API. Maps use MapLibre + OpenFreeMap + OSRM; export uses GPX and calendar files and a shareable trip link: free, no keys.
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

1. **GPX route file, `.ics` calendar file, and the trip link through the Web Share API** (chosen). All client-side, no keys. GPX is the common route format for navigation and mapping apps; on phones, `navigator.share` opens the native share sheet with the trip link.
2. Spreadsheet export (CSV). Not chosen: on the road a route and a calendar entry are what get used.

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

UI/UX skill: `ui-ux-pro-max` (github.com/nextlevelbuilder/ui-ux-pro-max-skill), chosen by the owner as the most popular dedicated UI/UX skill. It is required for all UI work: the owner installs it before the CSS phase, and the CSS phase uses it.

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
- **Mock at the edge:** new tests stub NPS and NWS HTTP calls with recorded fixtures, so they are fast and do not flake on the real APIs. Existing integration tests that hit real services stay as they are.
- **Do not write tests for:** CSS, styling, snapshot output, PWA config, thin components that only render props, or type-level checks that `tsc` already covers.
- **Type checking is a test:** `tsc --noEmit` runs in CI for client and server.

## Design

Work happens in six phases here, in this order. Each phase ends green in CI.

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

- Replace the stub with an export menu: "Share trip" (Web Share API with the trip link, else copy the link), "Download GPX" (stops as waypoints and the route as a track; shown when the trip has a route), "Add to calendar" (`.ics`, one all-day event per day).
- Pure functions `toGpx(route, stops)` and `toIcs(tripDetails)` with unit tests.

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

The plan (`docs/superpowers/plans/2026-12-06-finish-trailblzrs.md`) has seven phases and holds the task detail. Plan Phase 2, the road trip planner, serves goal 6 and has no phase above. It covers park alerts, routing and geocoding, the day planner, the planner screen, the trip map, itinerary extras, car lookup and the explore map.

| This spec | Plan |
| --- | --- |
| Phases 0 and 1 | Phases 0 and 1 |
| none | Phase 2: Road trip planner |
| Phases 2 to 5 | Phases 3 to 6 |

### Small fixes along the way

- Remove the debug `console.log` in `TripsService.getTripById`.
- `README.md` describes the product: what it does, setup, design notes and roadmap.

## Parked

Filtering by activity, helmet and rate limiting, structured logging, scheduled data refresh. Revisit after phase 5.

## Left to the builder

File layout for new helpers, icon set choice, exact palette values, and test fixture shape.

TL;DR: TypeScript first, then backend gaps, editing, export, PWA, and the CSS revamp last; test-first on logic and API contracts, each phase green in CI.
