# Finish Trailblzrs Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Convert Trailblzrs to TypeScript, add weather ratings, trip editing and route export, add a minivan road-trip planner with a route map, ship it as an offline-capable PWA, and give it a modern minimalist mobile-first look.

**Architecture:** Express + Mongoose API and a React 19 + Vite client, both in strict TypeScript. Trip building moves into one server function shared by POST and PUT. All trip data and settings live in MongoDB; the client never uses `localStorage` or `sessionStorage`. Offline reading comes from the service worker's cache of trip API responses. In production one Express process serves the API and `client/dist`.

**Tech Stack:** TypeScript (strict), React 19, Vite 6, react-router 7, Express 4, Mongoose 8 (MongoDB Atlas), Jest 29 (ts-jest ESM on server, babel-jest on client), supertest, Testing Library, vite-plugin-pwa, Google Maps Platform (`@vis.gl/react-google-maps`, Places API (New), Geocoding API, Routes API).

**Tickets:** one GitHub issue per task, one milestone per phase; one branch and pull request per issue, closing it with `Closes #<n>`. Follow the agent-safeguards `conventions` skill for issues, branches, commits and PRs, and run its `spec-check` skill before opening each task's issue.

**Spec:** `docs/superpowers/specs/2026-12-06-finish-trailblzrs-design.md`

## Global Constraints

- TypeScript `strict: true` on client and server; `tsc --noEmit` passes in CI for both.
- Test-first for every behaviour change. Tests only for logic, API contracts and user flows; none for CSS, snapshots, PWA config or display-only components.
- New tests stub NPS and NWS HTTP with fixtures; existing real-service integration tests stay as they are.
- API envelope stays `{ success: true, data }` / `{ success: false, message, details }`.
- A trip needs at least 1 park selection. Each selection: `parkId` non-empty string, `visitDate` matching `^\d{4}-\d{2}-\d{2}$`.
- Date picker caps new dates at today + 7. A planned trip spans at most 14 days.
- Persistence: MongoDB only. No `localStorage`, `sessionStorage` or IndexedDB in client code.
- External services: Google Maps Platform (Maps JavaScript API, Places API (New), Geocoding API, Routes API), NPS, NWS. Two keys: a server key in `server/.env` and a restricted browser key. The Google design and tasks are in `docs/superpowers/plans/2026-12-06-google-maps-migration.md`.
- Vehicle: the user picks their actual car (year, make, model, trim) from fueleconomy.gov; MPG comes from that record and the default gas price from fueleconomy.gov's national average for the car's fuel type. Default car: 2025 Toyota Sienna 2WD (fueleconomy.gov id `48904`, 36 mpg combined), 7 passengers. Default daily drive limit: 6 hours.
- Copy, exact: "Forecast available within 7 days of your visit", "Offline: showing the last copy loaded on this device", "This trip hasn't been opened on this device yet. Connect to load it.", day ratings "Great day", "Okay day", "Rough day".
- Tap targets at least 44 by 44 px; WCAG AA contrast.
- No accounts, Tailwind, CSS-in-JS or component libraries. Component styles are co-located CSS Modules, starting in Task 11. Colours, spacing, type, radius and shadow come from tokens; one-off effects such as photo gradients and blur may be literal. No client CSS file except `tokens.css` holds a hex colour.
- Server data on the client: TanStack Query hooks only, no hand-built caches or fetch effects. No query persister.

## Review Focus

1. **One park's NWS call fails or times out.** The trip still saves; that park's forecast fields are `null`. (Task 4)
2. **Evening forecast periods in western time zones.** A period starting `2026-12-06T18:00:00-08:00` belongs to 2026-12-06, not 2026-12-07. (Task 3)
3. **Saving fails (API or MongoDB down).** An error shows and the park selections stay, so the user can retry without re-picking. (Task 15)
4. **A trip link opened offline on a device that never loaded it, including on Wi-Fi with no internet.** Shows the "hasn't been opened on this device" copy, not a spinner or a crash. (Task 18)
5. **Google's routing call fails or the daily quota is used up.** The planner says so and offers manual date picking; nothing else breaks. (Tasks 10 and 11)

## Parallel waves

Each task runs in its own session and git worktree, on branch `task-<n>-<slug>` from the latest `main`. A task may start only when every task it depends on is merged to `main`. Tasks in the same wave can run at the same time.

| Wave | Tasks (parallel) | Depends on |
|---|---|---|
| 0 | 0 adopt agent-safeguards | none |
| 1 | 1 server TS, 2 client TS | 0 |
| 2 | 3 forecast, 6 serve client, 7 alerts, 8 routing and geocoding, 22 car lookup, 19 design tokens, 24 client data layer | 3, 6, 7, 8, 22 need 1; 19 and 24 need 2 |
| 3 | 4 trip builder, 9 day planner | 4 needs 3; 9 needs 8 |
| 4 | 5 PUT trips | 4 |
| 5 | 10 plan endpoint | 4, 5, 8, 9 |
| 6 | 11 planner screen, 14 trip list endpoint, 16 GPX and ICS | 11 needs 2, 10, 22, 24; 14 and 16 need 10 |
| 7 | 12 trip map, 15 edit and trip list | 12 needs 11; 15 needs 5, 14 and 24 |
| 8 | 13 alerts and weather swaps, 17 export menu, 23 explore map | 13 needs 3, 7, 12; 17 needs 15 and 16; 23 needs 12 |
| 9 | 18 PWA | 6, 15 |
| 10 | 20 rebuild screens to the sketch, then 21 audit and README | 20 needs 11–13, 15, 17–19, 23; 21 needs 20 |

Shared files that several tasks append to (`server/src/types.ts`, `client/src/types.ts`, `server/src/app.ts`): rebase on `main` before opening the PR and keep additions in separate blocks to keep conflicts trivial.

---

## File structure

Server (`server/src`):
- `types.ts`: domain types (`ParkSelection`, `Forecast`, `TripDay`, `ParkDetails`, `ApiResponse<T>`). Source of truth.
- `services/forecastParsing.ts`: pure NWS response parsing (new).
- `services/tripBuilder.ts`: `validateParkSelections`, `buildTripDetails` (new).
- `app.ts`: Express app construction, exported for tests; `index.ts` only connects DB and listens (split from today's `index.js`).
- Existing files renamed `.js` to `.ts`, same responsibilities.

Client (`client/src`):
- `types.ts`: mirrors server types.
- `lib/exportTrip.ts`: `toGpx`, `toIcs` (new).
- `lib/dayRating.ts`: `feelsLikeF`, `rateDay` (new, Task 13).
- `lib/tripLabel.ts`: `formatDateRange`, `daysUntil` for My trips cards (new, Task 20).
- `api/`: `ParksApi`, `TripsApi`, `PlanApi`, `VehiclesApi` classes over an injected HTTP client, and `ApiProvider` (Task 24; `PlanApi` and `VehiclesApi` in Task 11).
- `queries/`: query and mutation hooks, one file per resource (Task 24).
- `contexts/TripDraftContext.tsx` replaces `ParksContext.tsx` and `TripsContext.tsx` (Task 24).
- `components/ExportMenu.tsx` replaces `ExportButton.jsx`.
- `components/TripList.tsx`: saved trips on bare `/trips` (new).
- `components/icons.tsx`: inline SVG icons (new, Task 20).
- `components/TabBar.tsx`, `TripTray.tsx`, `PhotoCard.tsx`, `CarImage.tsx` and `assets/cars/<bodyType>.svg`: the sketch's shared pieces (new, Task 20).
- `styles/tokens.css`, `styles/base.css` replace `index.css` (Task 19). Each component and page gets a co-located `<Name>.module.css` (Task 11 already added three).

---

## Phase 0: Repo workflow and TypeScript

### Task 0: Adopt agent-safeguards for the PR workflow

The kit is `kinskiwu/agent-safeguards` (private, v0.9.0). Its README section "Adopt the kit in a repository" is the source of truth; follow it in order.

**Files:**
- Create: `.agent-safeguards.toml`, `.github/workflows/agentic.yml`, `.pre-commit-config.yaml`, `.claude/settings.json`, `renovate.json` (from the kit's `templates/repo/`)
- Modify: `.github/pull_request_template.md` (kit template)
- Modify: `docs/decisions/2026-12-06-agent-auto-merge.md`, `docs/superpowers/plans/session-prompt.md` (rebase merges)
- Create: `AGENTS.md` (merge in `AGENTS.kit.md`), `CLAUDE.md` (generated from it), `docs/plans/`

- [ ] **Step 1:** The owner enables **Settings → Actions → General → Access** on `kinskiwu/agent-safeguards` for repositories owned by `kinskiwu` (a manual step; ask and wait).
- [ ] **Step 2:** PR 1: the kit's pull request template, `docs/plans/`, `AGENTS.md` (the kit rules and a short project section: stack, `npm test`, and `npm run typecheck` per package once it exists), and the `CLAUDE.md` generated from it.
- [ ] **Step 3:** PR 2, gate-only: `.agent-safeguards.toml` (work type `fullstack`; `fast` = lint, `full` = lint, the client's `npm test`, the server's credential-free test suite, and the kit's `instructions-lint`, `gate-change` and `pr-evidence`; see the kit's `docs/work-types.md`) and the four pin files with `OWNER` = `kinskiwu`, `<tag>` = newest kit tag, `<sha>` = that tag's commit. Nothing else in this PR. Typecheck joins `fast` and `full` in a later gate-only PR, opened after Tasks 1 and 2 merge.
- [ ] **Step 4: Verify.** Both PRs green; the `agentic` workflow's `check` job runs on PR 2.
- [ ] **Step 5:** The owner requires the `agentic` `check` job on `main` (branch protection; ask and wait).

### Task 1: Convert the server to TypeScript

**Files:**
- Create: `server/tsconfig.json`, `server/src/types.ts`, `server/src/app.ts`
- Rename: every `server/src/**/*.js` to `.ts`; every `server/__tests__/*.js` to `.ts`
- Modify: `server/package.json`, `server/jest.config.js`, root `package.json` scripts, `eslint.config.js`, `.github/workflows/integration_tests.yml`

**Interfaces:**
- Produces: `server/src/types.ts`:
  ```ts
  export interface ParkSelection { parkId: string; visitDate: string }
  export interface Forecast {
    high: number | null; low: number | null; weather: string | null;
    windSpeed: string | null; humidity: number | null;
    precipitationChance: number | null; icon: string | null;
  }
  export interface ParkDetails { parkId: string; parkName: string; state: string; npsLink: string; directions: string }
  export interface TripDay { date: string; parkDetails: ParkDetails[]; forecastDetails: (Forecast & { parkId: string })[] }
  export type ApiResponse<T> = { success: true; data: T } | { success: false; message: string; details?: string };
  ```
- Produces: `server/src/app.ts` exports `createApp(): Express` (all middleware and routers, no `listen`).

- [ ] **Step 1:** Add dev dependencies: `typescript`, `ts-jest`, `tsx`, `@types/express`, `@types/cors`, `@types/supertest`, `@types/node`, `typescript-eslint`.
- [ ] **Step 2:** `server/tsconfig.json`: `strict: true`, `module` and `moduleResolution` `NodeNext`, `target` `ES2022`, `outDir` `dist`, `rootDir` `src`. Relative imports keep their `.js` suffix (NodeNext rule).
- [ ] **Step 3:** `server/jest.config.js`: preset `ts-jest/presets/default-esm`, `extensionsToTreatAsEsm: ['.ts']`, `moduleNameMapper: { '^(\\.{1,2}/.*)\\.js$': '$1' }`, `testMatch: ['<rootDir>/__tests__/**/*.{test,integration}.ts']`. Keep the `--experimental-vm-modules` test script so `jest.unstable_mockModule` keeps working.
- [ ] **Step 4:** Rename files and add types until `npx tsc --noEmit` passes. Type Mongoose models by schema inference (`InferSchemaType`). Move app construction into `createApp()` in `app.ts`; `index.ts` calls `connectDB()` then `createApp().listen(PORT)`.
- [ ] **Step 5:** Scripts: server `dev` = `tsx watch src/index.ts`, `build` = `tsc`, `start` = `node dist/index.js`, `typecheck` = `tsc --noEmit`. Root `dev:server` = `cd server && npm run dev`; root `start:server` = `cd server && npm run build && npm start`.
- [ ] **Step 6:** CI server job: `testMatch` glob to `*.integration.?(ts)`; add a `npm run typecheck` step before tests. This workflow edit is a protected path: put it in its own gate-only PR, opened and merged first, so the renamed tests keep running.
- [ ] **Step 7:** ESLint: server block uses `typescript-eslint` recommended for `server/**/*.ts`.
- [ ] **Step 8: Verify.** Run `cd server && npm run typecheck && npm test`. Expected: tsc exits 0; every existing suite passes with the same test count as before the rename (4 in `trips.integration`).
- [ ] **Step 9: Commit** `chore(server): convert to TypeScript`.

### Task 2: Convert the client to TypeScript

**Files:**
- Create: `client/tsconfig.json`, `client/src/types.ts`, `client/src/vite-env.d.ts`
- Rename: `client/src/**/*.jsx` to `.tsx`, `.js` to `.ts`; `client/__tests__/*` and `client/__mocks__/*` likewise; `vite.config.js` to `vite.config.ts`
- Modify: `client/package.json`, `client/jest.config.js`, `client/.babelrc.json`, `client/index.html` (`/src/main.tsx`), `eslint.config.js`, CI client job

**Interfaces:**
- Consumes: server `types.ts` (Task 1).
- Produces: `client/src/types.ts` with the same `ParkSelection`, `Forecast`, `ParkDetails`, `TripDay`, `ApiResponse<T>` as the server, plus `Park` (the shape `GET /api/parks` returns, read from `parkSchema`).

- [ ] **Step 1:** Add dev dependencies `typescript`, `@babel/preset-typescript`, `typescript-eslint`. Add `@babel/preset-typescript` to `.babelrc.json`.
- [ ] **Step 2:** `client/tsconfig.json`: `strict: true`, `jsx: react-jsx`, `moduleResolution: bundler`, `noEmit: true`, `types: ["vite/client", "jest", "@testing-library/jest-dom"]`.
- [ ] **Step 3:** `client/jest.config.js`: `testMatch` `*.{test,integration}.{ts,tsx}`; transform `^.+\\.(ts|tsx|js|jsx)$` with `babel-jest`.
- [ ] **Step 4:** Rename and type. Contexts get typed values: `createContext<ParksContextValue | null>(null)`, and `useParks()` / `useTrips()` throw when used outside their provider.
- [ ] **Step 5:** Scripts: `typecheck` = `tsc --noEmit`. CI client job: `testMatch` glob to `*.integration.?(ts|tsx)`; add `npm run typecheck`. The workflow edit goes in its own gate-only PR (combine with Task 1's if both are open).
- [ ] **Step 6: Verify.** Run `cd client && npm run typecheck && npm test && npm run build`. Expected: tsc exits 0; 5 tests in `Parks.integration` pass; Vite build succeeds.
- [ ] **Step 7: Commit** `chore(client): convert to TypeScript`.

---

## Phase 1: Backend completeness

### Task 3: Forecast parsing with humidity, rain chance and local dates

**Files:**
- Create: `server/src/services/forecastParsing.ts`, `server/__tests__/forecastParsing.test.ts`, `server/__tests__/fixtures/nwsForecast.json`, `server/__tests__/fixtures/nwsGridData.json`
- Modify: `server/src/services/forecastService.ts`

**Interfaces:**
- Consumes: `Forecast` (Task 1).
- Produces:
  - `localDate(isoWithOffset: string): string`: first 10 characters.
  - `utcOffsetMinutes(isoWithOffset: string): number`: e.g. `-480` for `-08:00`.
  - `parseDailyForecast(periods: NwsPeriod[], visitDate: string): Omit<Forecast, 'humidity'>`
  - `averageHumidity(values: { validTime: string; value: number | null }[], visitDate: string, offsetMinutes: number): number | null`
  - `ForecastService.getForecastByParkId(parkId: string, visitDate: string): Promise<Forecast>`: unchanged name, now returns all seven fields.

Fixtures: trim a real response for one point to 4 periods and 30 hourly humidity values. Keep it realistic: periods carry `-08:00` offsets, grid `validTime` is UTC like `2026-12-06T02:00:00+00:00/PT1H`.

- [ ] **Step 1: Write the failing tests** in `forecastParsing.test.ts`:
  ```ts
  test('evening period with -08:00 offset counts on its local date', () => {
    expect(localDate('2026-12-06T18:00:00-08:00')).toBe('2026-12-06');
  });
  test('parseDailyForecast takes high, weather, wind, rain chance and icon from the daytime period and low from the night period', () => {
    expect(parseDailyForecast(fixture.periods, '2026-12-06')).toEqual({
      high: 58, low: 34, weather: 'Sunny', windSpeed: '5 mph', precipitationChance: 10,
      icon: 'https://api.weather.gov/icons/land/day/few?size=medium',
    }); // values from the fixture
  });
  test('parseDailyForecast returns all nulls when no period matches the date', () => { /* visitDate '2027-01-30' */ });
  test('averageHumidity averages only hours on the local visit date and rounds', () => {
    // fixture hours 08:00Z..07:00Z next day = local 00:00..23:00 on 2026-12-06 at -480
    expect(averageHumidity(grid.values, '2026-12-06', -480)).toBe(/* computed from fixture */);
  });
  test('averageHumidity returns null when no hours match', () => {});
  test('averageHumidity ignores null values', () => {});
  ```
- [ ] **Step 2:** Run `cd server && npm test -- forecastParsing`. Expected: FAIL, module not found.
- [ ] **Step 3:** Implement the four functions in `forecastParsing.ts`. `precipitationChance` is `period.probabilityOfPrecipitation?.value ?? null`.
- [ ] **Step 4:** Run the same command. Expected: PASS.
- [ ] **Step 5:** In `ForecastService.getForecastFromNWSApi`, fetch `properties.forecast` and `properties.forecastGridData` in parallel (`Promise.all`), then combine `parseDailyForecast` and `averageHumidity`, with the offset taken from the first period's `startTime`. Remove the UTC `toISOString()` date matching.
- [ ] **Step 6:** Run `npm test && npm run typecheck`. Expected: all pass.
- [ ] **Step 7: Commit** `feat(server): add humidity and rain chance, match forecast days on local date`.

### Task 4: Shared trip builder with validation and graceful forecast failure

**Files:**
- Create: `server/src/services/tripBuilder.ts`, `server/__tests__/tripBuilder.test.ts`
- Modify: `server/src/controllers/tripsController.ts` (createTrip uses the builder), `server/src/models/tripSchema.ts` (add `humidity: Number`, `precipitationChance: Number`, `icon: String` to `forecastDetails`)

**Interfaces:**
- Consumes: `ParksService.getParksByIds(ids: string[])`, `ForecastService.getForecastByParkId` (Task 3), types from Task 1.
- Produces:
  - `validateParkSelections(input: unknown): { ok: true; selections: ParkSelection[] } | { ok: false; message: string }`
  - `buildTripDetails(selections: ParkSelection[], deps: { parksService: Pick<ParksService, 'getParksByIds'>; forecastService: Pick<ForecastService, 'getForecastByParkId'> }): Promise<TripDay[]>`. Throws `MissingParksError` (exported, with `missingIds: string[]`) when parks are absent from the DB.
  - `EMPTY_FORECAST: Forecast` (all `null`).

- [ ] **Step 1: Write the failing tests** in `tripBuilder.test.ts`, with plain object stubs for `deps`:
  ```ts
  test('rejects an empty selection list and accepts a single park', () => {
    expect(validateParkSelections([])).toEqual({ ok: false, message: 'Add at least one park' });
    expect(validateParkSelections(fiveSelections.slice(0, 1)).ok).toBe(true);
  });
  test('rejects a selection with a bad visitDate', () => { /* '2026/12/06' -> ok false, message names the index */ });
  test('rejects duplicate parkIds', () => { /* message 'Each park can appear only once' */ });
  test('rejects non-array input', () => {});
  test('groups selections by date, sorted ascending', async () => { /* two dates out of order -> TripDay[] in date order */ });
  test('a failed forecast stores EMPTY_FORECAST for that park and the trip still builds', async () => {
    // forecastService rejects for 'park-2' only
    expect(day.forecastDetails.find(f => f.parkId === 'park-2')).toEqual({ parkId: 'park-2', ...EMPTY_FORECAST });
  });
  test('forecasts are requested in parallel', async () => { /* all 5 calls started before any resolves */ });
  test('throws MissingParksError listing ids absent from the DB', async () => {});
  ```
- [ ] **Step 2:** Run `npm test -- tripBuilder`. Expected: FAIL, module not found.
- [ ] **Step 3:** Implement with `Promise.allSettled` over every selection's forecast.
- [ ] **Step 4:** Run it. Expected: PASS.
- [ ] **Step 5:** Refactor `createTrip` to `validateParkSelections` (400 on failure with its message) and then `buildTripDetails`. In `trips.integration`, change the minimum-parks test to send an empty list instead of 1 park. `MissingParksError` maps to the existing 500 response with the same details text. Update schema fields.
- [ ] **Step 6:** Run `npm test && npm run typecheck`. Expected: all pass, including the existing `POST /api/trips` tests, unchanged apart from the minimum-parks test.
- [ ] **Step 7: Commit** `refactor(server): shared trip builder with validation and parallel forecasts`.

### Task 5: `PUT /api/trips/:tripId`

**Files:**
- Modify: `server/src/controllers/tripsController.ts`, `server/src/routes/tripsRouter.ts`, `server/src/services/tripsService.ts` (add `updateTrip`, remove the debug `console.log` in `getTripById`)
- Test: `server/__tests__/trips.integration.ts`

**Interfaces:**
- Consumes: `validateParkSelections`, `buildTripDetails` (Task 4).
- Produces: `TripsService.updateTrip(tripId: string, tripDetails: TripDay[], extras?: TripExtras): Promise<{ tripId: string } | null>` (`findOneAndUpdate` without upsert; `null` when absent). A PUT replaces the whole trip: a stored `route` or `vehicle` that the body omits is cleared. `PUT /api/trips/:tripId` with body `{ parkSelections, route?, vehicle? }` returns 200 `{ success: true, data: { tripId } }`, 404 when absent, 400 on invalid input.

- [ ] **Step 1: Write the failing tests** in `trips.integration.ts`, following the file's existing prototype-mocking pattern:
  ```ts
  test('PUT /api/trips/:tripId updates an existing trip', async () => { /* updateTrip resolves { tripId: 'trip-1' } -> 200, body.data.tripId === 'trip-1' */ });
  test('PUT /api/trips/:tripId returns 404 for a missing trip', async () => { /* updateTrip resolves null -> 404, success false */ });
  test('PUT /api/trips/:tripId returns 400 for an empty park list', async () => {});
  test('PUT /api/trips/:tripId accepts a past date and stores null forecast', async () => {
    // forecast rejects -> 200; updateTrip called with forecastDetails all null
  });
  ```
- [ ] **Step 2:** Run `npm test -- trips`. Expected: the 4 new tests FAIL (404 route not found).
- [ ] **Step 3:** Implement `updateTrip` and the controller method and route, following the existing `res.locals` pattern.
- [ ] **Step 4:** Run `npm test && npm run typecheck`. Expected: all pass.
- [ ] **Step 5: Commit** `feat(server): update trips with PUT /api/trips/:tripId`.

### Task 6: Serve the client from Express in production

**Files:**
- Modify: `server/src/app.ts`, `server/src/index.ts`, root `package.json`
- Test: `server/__tests__/app.integration.ts` (the server CI job runs only `*.integration.ts`)

**Interfaces:**
- Consumes: `createApp` (Task 1).
- Produces: `createApp({ clientDist?: string })`. When `clientDist` is set, it serves static files from it and answers non-`/api` GET requests with `index.html`. `index.ts` passes `fileURLToPath(new URL('../../client/dist', import.meta.url))` (ESM has no `__dirname`) when `NODE_ENV === 'production'`.

- [ ] **Step 1: Write the failing tests** with a temp dir containing `index.html` (`<p>app</p>`):
  ```ts
  test('GET /trips/abc returns index.html when clientDist is set', async () => {});
  test('GET /api/unknown still returns the JSON 404', async () => {});
  test('without clientDist, GET /trips/abc is 404', async () => {});
  ```
- [ ] **Step 2:** Run `npm test -- app`. Expected: FAIL.
- [ ] **Step 3:** Implement with `express.static` plus a final GET handler registered after the `/api` 404. Mount that 404 at `/api`, not `/api/*`, so a bare `GET /api` stays a JSON 404.
- [ ] **Step 4:** Run `npm test && npm run typecheck`. Expected: PASS.
- [ ] **Step 5:** Root `package.json`: `build` = `cd client && npm run build && cd ../server && npm run build`; `start` = `cd server && NODE_ENV=production npm start`. Delete `start:server` and `start:client`.
- [ ] **Step 6: Commit** `feat(server): serve built client in production`.

---

## Phase 2: Road trip planner (minivan)

External services here are Google Maps Platform and NPS. Two Google keys: `GOOGLE_MAPS_SERVER_KEY` in `server/.env`, and a restricted browser key `VITE_GOOGLE_MAPS_BROWSER_KEY` in `client/.env.local`, with the Map ID `VITE_GOOGLE_MAPS_MAP_ID`. NPS needs `NPS_API_KEY` in `server/.env`. The server calls Routes, Places, Geocoding and NPS, so one place holds the server keys and sets the User-Agent. Routes API allows 3,000 queries a minute, so no call is throttled. Google answers are never cached.

Service picks (2026-12-06): Google Maps Platform for the map, place search, reverse lookup and routing, because its terms bar using its geocoding, places and routing content with a non-Google map. The choice is in `docs/decisions/2026-12-06-google-maps-platform.md`, the design in the spec's "Google Maps Platform" section, and the tasks in `docs/superpowers/plans/2026-12-06-google-maps-migration.md`.

### Task 7: Park alerts from NPS

**Files:**
- Modify: `server/src/models/parkSchema.ts` (add `parkCode: String`, `imageCredit: String`, `imageAlt: String`), `server/src/services/parksService.ts` (store `park.parkCode` and the first image's `credit` and `altText`; add `getAlerts`), `server/src/routes/parksRouter.ts`, `server/src/controllers/parksController.ts`
- Create: `server/__tests__/alerts.integration.ts`, `server/__tests__/fixtures/npsAlerts.json`

**Interfaces:**
- Produces: `ParkAlert { id: string; title: string; description: string; category: string; url: string; lastIndexedDate: string }` in `types.ts`. `ParksService.getAlerts(parkId: string): Promise<ParkAlert[]>` calls `GET https://developer.nps.gov/api/v1/alerts?parkCode=<code>` with header `X-Api-Key`. `GET /api/parks/:parkId/alerts` returns `{ success: true, data: { alerts: ParkAlert[] } }`.

Fields verified live on 2026-12-06: `category, description, id, lastIndexedDate, parkCode, relatedRoadEvents, title, url`. NPS rate limit: 1,000 requests per hour per key, 429 over it.

- [ ] **Step 1: Write the failing tests:**
  ```ts
  test('GET /api/parks/:parkId/alerts maps NPS alerts to ParkAlert', async () => {});
  test('returns an empty list when the park has no alerts', async () => {});
  test('returns 404 when the park is not in the DB', async () => {});
  test('an NPS 429 or 5xx returns 200 with an empty list, so the itinerary still renders', async () => {});
  test('alerts are cached in memory for 15 minutes per park', async () => { /* second call within 15 min makes no HTTP request */ });
  ```
- [ ] **Step 2:** Run `cd server && npm test -- alerts`. Expected: FAIL.
- [ ] **Step 3:** Implement. Parks already stored without `parkCode` get it on their next `GET /api/parks` refresh; `getAlerts` falls back to parsing it from `npsLink` (`https://www.nps.gov/<code>`).
- [ ] **Step 4:** Run `npm test && npm run typecheck`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(server): park alerts from NPS`.

### Task 8: Routing and geocoding services

**Files:**
- Modify: `server/src/config/loadConfig.ts` (`GOOGLE_MAPS_SERVER_KEY`), `server/src/index.ts` (builds both services)
- Create: `server/src/services/routingService.ts`, `server/src/services/geocodingService.ts`, `server/__tests__/routingService.test.ts`, `server/__tests__/geocodingService.test.ts`, `server/__tests__/fixtures/routesCompute.json`, `server/__tests__/fixtures/routesDirections.json`, `server/__tests__/fixtures/placesAutocomplete.json`, `server/__tests__/fixtures/placeDetails.json`, `server/__tests__/fixtures/geocodeReverse.json`

**Interfaces:**
- Produces in `types.ts`:
  ```ts
  export interface LatLon { lat: number; lon: number }
  export interface Place { placeId: string; label: string; lat: number; lon: number }
  export interface PlaceSuggestion { placeId: string; label: string }
  export interface Leg { durationSec: number; distanceM: number }
  export interface OptimizedRoute { order: number[]; legs: Leg[]; geometry: [number, number][] } // order: input index per visit position; geometry [lon, lat]
  ```
- Produces: `RoutingService(apiClient: Pick<typeof axios, 'post'>, apiKey)` with `optimize(points: LatLon[], opts: { roundTrip: boolean }): Promise<OptimizedRoute>` (the first point is the start) and `directions(waypoints)`, which rebuilds a saved trip's route without optimization. Both call Routes API `computeRoutes` with the key in `X-Goog-Api-Key` and a field mask in `X-Goog-FieldMask`. `order` comes from `optimizedIntermediateWaypointIndex`, legs from `routes[0].legs[]` (`duration` is a string such as `"1234s"`), and geometry from `polyline.geoJsonLinestring`.
- Produces: `GeocodingService(apiClient: Pick<typeof axios, 'get' | 'post'>, apiKey)` with `search(query, sessionToken): Promise<PlaceSuggestion[]>` (Places API (New) Autocomplete, at most 5 US suggestions), `resolve(placeId, sessionToken?): Promise<Place>` (Place Details) and `reverse(lat, lon): Promise<Place>` (Geocoding API). It keeps no cache.
- Every Google call sends `timeout: 8000`, and no call is throttled.

The request shapes, masks and error mapping are in `docs/superpowers/plans/2026-12-06-google-maps-migration.md`, Tasks G3 and G4.

- [ ] **Step 1:** Read the Routes API, Places API (New) and Geocoding API docs (developers.google.com/maps) and confirm the URLs, field masks and response fields. If they contradict this task, stop and report.
- [ ] **Step 2: Write the failing tests** (axios stubbed with the fixtures):
  ```ts
  test('optimize builds the computeRoutes body, headers and field mask for a round trip', async () => {});
  test('optimize maps optimizedIntermediateWaypointIndex to order and legs to durationSec/distanceM', async () => {});
  test('optimize one-way sends the last point as the destination', async () => {});
  test('optimize throws RoutingUnavailableError on a response with no routes or an HTTP error', async () => {});
  test('directions keeps the given waypoint order and sends no optimizeWaypointOrder', async () => {});
  test('search maps suggestions to at most 5 PlaceSuggestions and passes the session token', async () => {});
  test('resolve returns the Place with its coordinates', async () => {});
  test('reverse throws GeocodingUnavailableError on any status but OK', async () => {});
  test('no thrown error message contains the API key', async () => {});
  test('both services throw their unavailable error when the key is missing', () => {});
  ```
- [ ] **Step 3:** Run `npm test -- routingService geocodingService`. Expected: FAIL.
- [ ] **Step 4:** Implement. Strip axios errors to a status, because they carry the request config. Add `GOOGLE_MAPS_SERVER_KEY` to `loadConfig` and the README env list.
- [ ] **Step 5:** Run `npm test && npm run typecheck`. Expected: PASS.
- [ ] **Step 6: Commit** `feat(server): google routing and geocoding services`.

### Task 9: Day planner

**Files:**
- Create: `server/src/services/dayPlanner.ts`, `server/__tests__/dayPlanner.test.ts`

**Interfaces:**
- Consumes: `Leg` (Task 8).
- Produces in `types.ts`: `PlannedDay { date: string; parkIds: string[]; driveMinutes: number; distanceMiles: number; longDrive: boolean }`.
- Produces: `planDays(input: { parkIds: string[] /* in visit order */; legs: Leg[] /* legs[i] arrives at parkIds[i]; one extra final leg back home when round trip */; startDate: string; maxDriveMinutes: number; visitMinutes: number; dayMinutes: number }): { days: PlannedDay[]; daysNeeded: number }`.

Defaults the caller passes: `maxDriveMinutes` 360 (6 h), `visitMinutes` 180, `dayMinutes` 720. Algorithm:

```
day = new day(startDate)
for each leg i (arriving at parkIds[i], or home for the final round-trip leg):
  drive = round(leg.durationSec / 60)
  visits = day.parks + (1 unless home leg)
  if day has parks and (day.drive + drive > maxDriveMinutes
                        or day.drive + drive + visits * visitMinutes > dayMinutes):
    close day; day = new day(next date)
  add drive and miles (distanceM / 1609.344, 1 decimal) to day; add park unless home leg
  if drive > maxDriveMinutes: day.longDrive = true
close day
daysNeeded = number of days; days = all days (the caller warns when daysNeeded > 14)
```

- [ ] **Step 1: Write the failing tests:**
  ```ts
  test('five short legs fit within the daily limit and fill days in order', () => {});
  test('a leg longer than maxDriveMinutes gets its own day flagged longDrive', () => {});
  test('visit time closes a day even when drive time fits', () => { /* 3 parks * 180 + 200 drive > 720 */ });
  test('the round-trip home leg adds drive to the last day without a park', () => {});
  test('dates advance one calendar day per day across a month end', () => { /* 2026-12-30 start */ });
  test('daysNeeded reports 16 when the route needs 16 days', () => {});
  test('miles are rounded to one decimal', () => {});
  ```
- [ ] **Step 2:** Run `npm test -- dayPlanner`. Expected: FAIL.
- [ ] **Step 3:** Implement as specified.
- [ ] **Step 4:** Run it. Expected: PASS.
- [ ] **Step 5: Commit** `feat(server): day planner with daily drive limit`.

### Task 10: `POST /api/plan`, geocode endpoints, route stored on trips

**Files:**
- Create: `server/src/routes/planRouter.ts`, `server/src/controllers/planController.ts`, `server/src/services/tripRouteService.ts`, `server/src/controllers/tripRouteController.ts`, `server/src/routes/tripRouteRouter.ts`, `server/__tests__/plan.integration.ts`, `server/__tests__/tripRoute.integration.ts`
- Modify: `server/src/app.ts`, `server/src/index.ts`, `server/src/models/tripSchema.ts` (optional `route`, the stored shape), `server/src/controllers/tripsController.ts` (POST and PUT accept optional `route`; GET returns it)

**Interfaces:**
- Consumes: `RoutingService`, `GeocodingService` (Task 8), `planDays` (Task 9), `ParksService.getParksByIds`.
- Produces in `types.ts`:
  ```ts
  export interface TripRoute { start: Place; end: Place; roundTrip: boolean; maxDriveHours: number; days: PlannedDay[]; geometry: [number, number][] } // live: returned by POST /api/plan and GET /api/trips/:tripId/route, never stored
  export interface StoredDay { date: string; parkIds: string[] }
  export interface StoredRoute { startPlaceId: string; endPlaceId: string; roundTrip: boolean; maxDriveHours: number; days: StoredDay[] } // what a trip stores: no coordinates, labels, geometry or drive times
  export interface VehicleSettings { vehicleId?: number /* fueleconomy.gov id; absent for a hand-entered car */; label: string /* "2025 Toyota Sienna 2WD" */; mpg: number; fuelType?: string; passengers: number; pricePerGallon: number }
  export interface Trip { tripId: string; tripDetails: TripDay[]; route?: StoredRoute; vehicle?: VehicleSettings }
  ```
- POST and PUT `/api/trips` accept optional `route` (validated and copied down to the `StoredRoute` fields) and `vehicle`. `vehicle` is validated: `label` non-empty, `vehicleId` absent or a positive integer, `fuelType` absent or non-empty, `mpg` 5–150, `passengers` 1–15, `pricePerGallon` 0–20; otherwise 400. A vehicle with no `vehicleId` is a hand-entered car (`docs/decisions/2026-12-12-hand-entered-car.md`).
- Produces: `POST /api/plan` with body `{ start: Place; end?: Place; roundTrip: boolean; parkIds: string[]; startDate: string; maxDriveHours: number }`, at most 25 `parkIds`, returns 200 `{ success: true, data: { route: TripRoute; parkSelections: ParkSelection[]; daysNeeded: number } }`. `parkSelections` assigns each park its planned date, ready for `POST /api/trips`.
- Produces: `GET /api/geocode?q=&sessionToken=` returns `{ data: { suggestions: PlaceSuggestion[] } }`; `GET /api/geocode/place?placeId=&sessionToken=` returns `{ data: { place: Place } }`; `GET /api/geocode/reverse?lat=&lon=` returns `{ data: { place: Place } }`.
- Produces: `GET /api/trips/:tripId/route` returns `{ data: { route: TripRoute } }` with `Cache-Control: no-store`. It sends the stored visit order to `RoutingService.directions` with no optimization and reads the start and end labels with `GeocodingService.resolve`. A trip with no stored `startPlaceId` answers 404. The route is never written to MongoDB or cached by the server.

The stored route shape, the limit and the endpoint are detailed in Tasks G5 and G6 of `docs/superpowers/plans/2026-12-06-google-maps-migration.md`.

- [ ] **Step 1: Write the failing tests** (services stubbed on their prototypes, as in `trips.integration`):
  ```ts
  test('POST /api/plan returns route, dated parkSelections and daysNeeded', async () => {});
  test('POST /api/plan rejects an empty parkIds, a missing start, or maxDriveHours outside 1-12 with 400', async () => {});
  test('POST /api/plan one-way requires end, else 400', async () => {});
  test('POST /api/plan returns 503 "Route planning is unavailable right now. You can still pick dates by hand." when routing throws RoutingUnavailableError', async () => {});
  test('POST /api/trips with route and vehicle stores the vehicle and the `StoredRoute` fields, and GET returns them', async () => {});
  test('POST /api/trips rejects mpg 0 or passengers 20 with 400', async () => {});
  test('POST /api/plan rejects more than 25 parkIds with 400', async () => {});
  test('POST /api/trips stores only the StoredRoute fields and drops geometry and labels', async () => {});
  test('GET /api/geocode requires q of at least 3 characters and a UUID v4 sessionToken', async () => {});
  test('GET /api/geocode/place resolves a placeId to a Place', async () => {});
  test('GET /api/trips/:tripId/route returns the live route with no-store, and 404 for a trip with no stored route', async () => {});
  ```
- [ ] **Step 2:** Run `npm test -- plan`. Expected: FAIL.
- [ ] **Step 3:** Implement. The controller maps `OptimizedRoute.order` back to park IDs (index 0 is the start; for one-way the last point is the end), then calls `planDays`. `TripRouteService` rebuilds a saved trip's route from `StoredRoute.days` and describes its days with the same rounding as `planDays`.
- [ ] **Step 4:** Run `npm test && npm run typecheck`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(server): route planning endpoint, geocoding and trip route rebuild`.

### Task 24: Client data layer

**Files:**
- Create: `client/src/api/ParksApi.ts`, `client/src/api/TripsApi.ts`, `client/src/api/ApiProvider.tsx`, `client/src/queries/parks.ts`, `client/src/queries/trips.ts`, `client/src/contexts/TripDraftContext.tsx`, `client/__tests__/dataLayer.integration.tsx`
- Delete: `client/src/contexts/ParksContext.tsx`, `client/src/contexts/TripsContext.tsx`
- Modify: `client/src/main.tsx` (providers), `client/src/App.tsx`, `client/src/pages/Parks.tsx`, `client/src/pages/Trips.tsx`, `client/src/components/Pagination.tsx`, `ParksList.tsx`, `ParkCard.tsx`, `ActionControls.tsx`, `client/__tests__/Parks.integration.tsx`, `client/package.json` (`@tanstack/react-query`)

**Interfaces:**
- Consumes: `GET /api/parks`, `GET /api/trips/:tripId`, `POST /api/trips` (today's three calls).
- Produces: `ParksApi` and `TripsApi` classes, each `constructor(private http: Pick<typeof axios, 'get' | 'post' | 'put'> = axios)`, the same shape as the server's services. `<ApiProvider apis>` supplies the instances and `useApi()` reads them.
- Produces: `queries/parks.ts` `useParksPage({ page, state })`; `queries/trips.ts` `useTrip(tripId)` and `useSaveTrip()` (POST; invalidates `['trips']`). `ParksApi.getParks({ page, state })`, `TripsApi.getTrip(tripId)` and `TripsApi.createTrip(body)`; Task 15 adds `TripsApi.listTrips()` and `TripsApi.updateTrip(tripId, body)`. Trip queries, `useParksPage` and `useSaveTrip` use `networkMode: 'offlineFirst'`, and the trip and parks queries set `retry: false`. One `QueryClient` with an in-memory cache and no persister. `main.tsx` calls `onlineManager.setOnline(navigator.onLine)` at boot, because Query v5 starts online and only hears later `online` and `offline` events. No `@tanstack/react-query-devtools`: its panel saves state to `localStorage`.
- Produces: `TripDraftProvider` and `useTripDraft()`, holding what consumers read today: the park selections and `visitDate` from `ParksContext`, and `currentTripId` from `TripsContext`, so bare `/trips` still opens the last trip until Task 15 adds the list. Tasks 11 and 15 add the planned route, vehicle and editing trip id.
- Later tasks add `PlanApi` with `usePlaceSearch` and `useResolvePlace` (Task 11), and `TripsApi.getTripRoute` with `useTripRoute` (Task 15), on the same pattern. `useTripRoute` runs only online, never retries, and holds the live route in the in-memory query cache only. Detail: Task G8 of `docs/superpowers/plans/2026-12-06-google-maps-migration.md`.
- Produces: page, state filter and sort on `/` live in URL search params (`useSearchParams`); changing the state filter resets the page to 1.

- [ ] **Step 1: Write the failing tests** in `client/__tests__/dataLayer.integration.tsx`, rendering through `ApiProvider` with stub API objects and a fresh `QueryClient` with `retry: false`:
  ```ts
  test('changing page makes one parks request', async () => {});
  test('changing the state filter resets the page to 1', async () => {});
  test('a failed trip load shows the error once and does not re-request', async () => {});
  ```
- [ ] **Step 2:** Run `npm test -- dataLayer`. Expected: FAIL.
- [ ] **Step 3:** Add the API classes, `ApiProvider`, the query hooks and `TripDraftProvider`; move page, state and sort to search params; switch pages and components to the hooks; delete `ParksContext.tsx` and `TripsContext.tsx`.
- [ ] **Step 4:** Rewrite `Parks.integration.tsx` to pass `ApiProvider` stubs instead of `jest.mock('axios')`, and drop its `jest.mock` calls for the two deleted context modules. Render inside a `MemoryRouter`, a fresh `QueryClientProvider`, `ApiProvider` and `TripDraftProvider`; tests that preset selections pass them to `TripDraftProvider` as initial state.
- [ ] **Step 5: Verify.** Run `npm run typecheck && npm test && npm run build`. Expected: pass.
- [ ] **Step 6: Commit** `refactor(client): tanstack query data layer`.

### Task 11: Planner screen with car picker and fuel estimate

**Files:**
- Create: `client/src/pages/Plan.tsx`, `client/src/components/StartPointPicker.tsx`, `client/src/components/CarPicker.tsx`, `client/src/lib/fuel.ts`, `client/src/lib/sessionToken.ts`, `client/src/lib/storedRoute.ts`, `client/__tests__/fuel.test.ts`, `client/__tests__/Plan.integration.tsx`, `client/src/api/PlanApi.ts`, `client/src/api/VehiclesApi.ts`, `client/src/queries/plan.ts`, `client/src/queries/vehicles.ts`
- Modify: `client/src/App.tsx` (route `/plan`), `client/src/pages/Parks.tsx` ("Plan road trip" button, enabled at 1 or more selected parks), `client/src/contexts/TripDraftContext.tsx`, `client/src/api/ApiProvider.tsx` (register the two new classes), `client/src/types.ts` (mirror Task 8–10 and 22 types)

**Interfaces:**
- Consumes: `POST /api/plan`, `GET /api/geocode`, `GET /api/geocode/place`, `GET /api/geocode/reverse` (Task 10); `GET /api/vehicles/*` and `GET /api/fuel-prices` (Task 22).
- Produces: `client/src/lib/fuel.ts`:
  ```ts
  export const DEFAULT_VEHICLE_ID = 48904; // 2025 Toyota Sienna 2WD, fueleconomy.gov
  export const DEFAULT_PASSENGERS = 7;
  export function estimateFuel(input: { miles: number; mpg: number; pricePerGallon: number; passengers: number }): { gallons: number; cost: number; costPerPerson: number }; // gallons 1 decimal, money 2 decimals
  ```
- Produces: `<CarPicker value={VehicleSettings} onChange={(v: VehicleSettings) => void} />`: a sheet opened from the car card's "Change", with year, make, model, trim selects fed by Task 22; choosing a trim loads its MPG and sets the gas price to the national average for its fuel type (editable).
- Produces: `useTripDraft().applyPlan(selections: ParkSelection[], route: TripRoute): void`, plus `plannedRoute: TripRoute | null`. `POST /api/plan` is a mutation; vehicle menus are dependent queries (`enabled` per step) with a long `staleTime`. Create and update pass the stored route (`toStoredRoute(plannedRoute)`, the `StoredRoute` fields only) and `vehicle` along.
- Produces: `<StartPointPicker>` searches in two steps under one session token. `usePlaceSearch(text, enabled, sessionToken)` is a query keyed on the debounced text and the token, and returns suggestions. Choosing a suggestion calls `useResolvePlace()`, which returns the `Place` and ends the session; the next search gets a new token from `newSessionToken()` (a UUID v4). The suggestion list shows Google attribution. Detail: Task G8 of `docs/superpowers/plans/2026-12-06-google-maps-migration.md`.

- [ ] **Step 1: Write the failing tests:**
  ```ts
  test('estimateFuel: 1,200 miles at 20 mpg and $4.00 is 60.0 gal, $240.00, $34.29 each for 7', () => {});
  test('estimateFuel guards passengers < 1 as 1 and mpg <= 0 by throwing', () => {});
  test('plan screen loads the default Sienna with its mpg and the regular-gas national price', async () => {});
  test('car picker: choosing year, make, model and trim updates mpg, fuel type and gas price', async () => {});
  test('car picker: editing the gas price keeps the chosen car', async () => {});
  test('plan screen: "Use my location" fills the start via reverse geocode', async () => { /* navigator.geolocation stubbed */ });
  test('plan screen: denied location shows the place search', async () => {});
  test('plan screen: choosing a suggestion resolves it to a place with the same session token, and the next search uses a new token', async () => {});
  test('plan screen: more than 25 parks shows "Plan up to 25 parks at a time" and sends no request', async () => {});
  test('plan screen: Plan shows total miles, per-day drive time and miles, and the fuel estimate for the chosen car', async () => {});
  test('plan screen: daysNeeded 16 shows "This trip needs 16 days; the limit is 14. Remove a park or raise the daily drive limit." and disables "Use this plan"', async () => {});
  test('plan screen: 503 shows the unavailable copy and a "Pick dates by hand" link back to /parks', async () => {});
  test('plan screen: vehicle lookup failure falls back to a manual mpg field', async () => {});
  test('plan screen: "Use this plan" fills selections with planned dates and returns to /parks', async () => {});
  ```
- [ ] **Step 2:** Run `cd client && npm test -- fuel Plan`. Expected: FAIL.
- [ ] **Step 3:** Implement. When `daysNeeded` exceeds 14, show "This trip needs <n> days; the limit is 14. Remove a park or raise the daily drive limit." and disable "Use this plan". Controls: start (location, or search as you type with a 300 ms debounce from 3 characters, then a selection that resolves the suggestion), round trip or one-way (end picker when one-way), start date (today to today + 7), daily drive limit (1–12 h, default 6), car (CarPicker, default Sienna), passengers (default 7), gas price (prefilled, editable). Distance comes from the route; fuel = distance ÷ the car's combined MPG. Vehicle settings travel with the trip as `vehicle` (Task 10) and are saved in MongoDB; editing a trip restores them.
- [ ] **Step 4:** Run `npm test && npm run typecheck`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(client): road trip planner with car picker and fuel estimate`.

### Task 12: Trip map with the minivan route

**Files:**
- Create: `client/src/components/TripMap.tsx`, `client/src/components/minivanIcon.ts`, `client/src/components/GoogleMapsProvider.tsx`, `client/src/components/MapCanvas.tsx`
- Modify: `client/src/pages/Plan.tsx`, `client/src/pages/Trips.tsx`, `client/package.json` (`@vis.gl/react-google-maps`)

**Interfaces:**
- Consumes: `TripRoute` (Task 10).
- Produces: `<TripMap route={TripRoute} parks={{ parkId: string; name: string; lat: number; lon: number }[]} activeDay?: string />`. It draws inside `MapCanvas`, a `Map` from `@vis.gl/react-google-maps` with the Map ID `VITE_GOOGLE_MAPS_MAP_ID`, under `GoogleMapsProvider`, which takes the browser key `VITE_GOOGLE_MAPS_BROWSER_KEY`. It draws the route with `Polyline` from `geometry` (`[lng, lat]` pairs converted to `{ lat, lng }`), a numbered `AdvancedMarker` per park, and a minivan `AdvancedMarker` (inline SVG) at the start; it fits bounds to the route. With `activeDay`, that day's parks are highlighted. With no browser key the map slot shows "Map unavailable". The Google logo and terms link stay visible.

Verified 2026-12-06: `@vis.gl/react-google-maps` 1.10.2 supports React 19 (npm registry). `AdvancedMarker` needs a Map ID. The service worker never caches Google responses.

The map itself is a display component, and Google's script does not load in jsdom. Mock `TripMap` in the page tests. Task G9 of `docs/superpowers/plans/2026-12-06-google-maps-migration.md` tests the map components against a mocked `@vis.gl/react-google-maps`.

- [ ] **Step 1:** Read the `@vis.gl/react-google-maps` README (github.com/visgl/react-google-maps) and confirm the component names and props above. Then implement, keeping Google's logo and terms links untouched. Lazy-load the map with `React.lazy` so the map code stays out of the main bundle.
- [ ] **Step 2:** Offline: when `navigator.onLine` is false, render the park list as a simple SVG outline instead of the map, with the note "Map and drive times need a connection". The outline has no route line.
- [ ] **Step 3: Verify.** Run `npm run typecheck && npm test && npm run build`. Expected: pass. Run the app, plan a 5-park trip from Yosemite Valley, and check that the route draws, the minivan marks the start, and tapping a day highlights its parks at 390 px width.
- [ ] **Step 4: Commit** `feat(client): trip map with minivan route`.

### Task 13: Itinerary extras: alerts, weather swaps and day ratings

**Files:**
- Create: `client/src/lib/weatherSwaps.ts`, `client/__tests__/weatherSwaps.test.ts`, `client/src/lib/dayRating.ts`, `client/__tests__/dayRating.test.ts`
- Modify: `client/src/pages/Trips.tsx`, `client/src/api/ParksApi.ts` (alerts call), `client/src/queries/parks.ts` (alerts hook)

**Interfaces:**
- Consumes: `GET /api/parks/:parkId/alerts` (Task 7) through a per-park query hook (`useQueries`), `TripDay` with `precipitationChance` (Task 3).
- Produces: `suggestWeatherSwaps(days: TripDay[]): { fromDate: string; toDate: string; parkId: string }[]`. A park on a day with `precipitationChance >= 60` is suggested to move to an adjacent day (±1) whose parks all have `precipitationChance <= 30`. Nulls never trigger or receive a swap. At most one suggestion per park.
- Produces in `dayRating.ts`:
  - `feelsLikeF(forecast: Forecast): number | null`: heat index from `high` and `humidity` when `high >= 80`; wind chill from `high` and the top number in `windSpeed` (`"5 to 10 mph"` is 10) when `high <= 50` and wind is at least 3 mph; otherwise `high`. Use NWS's published heat index and wind chill equations (weather.gov) and cite them in the PR. `null` when an input it needs is `null`.
  - `rateDay(forecast: Forecast): 'great' | 'okay' | 'rough' | null`: `rough` when `precipitationChance >= 60` or feels like is below 32 or above 95; `great` when `precipitationChance <= 20` and feels like is 50 to 85; otherwise `okay`. `null` when `precipitationChance` or feels like is `null`. Labels: "Great day", "Okay day", "Rough day".

- [ ] **Step 1: Write the failing tests:**
  ```ts
  test('suggests moving a 70% rain park to an adjacent 10% day', () => {});
  test('does not suggest a non-adjacent day', () => {});
  test('null forecasts neither trigger nor receive a swap', () => {});
  test('feelsLikeF uses heat index at 80+, wind chill at 50 and below with wind, else the high', () => { /* test.each table, includes "5 to 10 mph" */ });
  test('rateDay: rain and feels-like bounds map to great, okay and rough; nulls give null', () => { /* test.each table at each boundary */ });
  test('itinerary shows each park\'s alerts collapsed under "Alerts (n)"', async () => {});
  test('itinerary renders when the alerts call fails', async () => {});
  ```
- [ ] **Step 2:** Run `npm test -- weatherSwaps dayRating Trips`. Expected: FAIL.
- [ ] **Step 3:** Implement. Each stop's weather row shows high and low, "Feels <n>°", rain chance and the day rating; humidity and wind move under a collapsed "Details". A suggestion shows as "Rain likely on <date>. <Park> looks drier on <date>." with no auto-apply; the user edits the trip to act on it. Show the trip's `TripMap` above the itinerary when `route` exists, plus per-day drive time and miles from `route.days`.
- [ ] **Step 4:** Run `npm test && npm run typecheck`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(client): alerts, weather swaps and day ratings on the itinerary`.

### Task 22: Car lookup from fueleconomy.gov

**Files:**
- Create: `server/src/services/vehicleService.ts`, `server/src/routes/vehiclesRouter.ts`, `server/src/controllers/vehiclesController.ts`, `server/__tests__/vehicles.integration.ts`, `server/__tests__/fixtures/fueleconomy/*.json`
- Modify: `server/src/app.ts`, `server/src/types.ts`

**Interfaces:**
- Produces in `types.ts`: `MenuItem { text: string; value: string }`, `VehicleSpec { vehicleId: number; label: string; mpg: number; cityMpg: number; highwayMpg: number; fuelType: string; vehicleClass: string }`, `FuelPrices { regular: number; midgrade: number; premium: number; diesel: number }`.
- Produces endpoints, each `{ success: true, data }`:
  - `GET /api/vehicles/years` → `{ items: MenuItem[] }`
  - `GET /api/vehicles/makes?year=` → `{ items: MenuItem[] }`
  - `GET /api/vehicles/models?year=&make=` → `{ items: MenuItem[] }`
  - `GET /api/vehicles/options?year=&make=&model=` → `{ items: MenuItem[] }` (`value` is the vehicle id)
  - `GET /api/vehicles/:id` → `{ vehicle: VehicleSpec }`
  - `GET /api/fuel-prices` → `{ prices: FuelPrices }`
- `VehicleSpec` gains `bodyType: 'minivan' | 'suv' | 'pickup' | 'van' | 'wagon' | 'hatchback' | 'sedan' | 'coupe'`, mapped from fueleconomy.gov `VClass` by `bodyTypeFromClass(vClass: string): BodyType` (e.g. "Minivan - 2WD" → minivan, "Small Sport Utility Vehicle 4WD" → suv, "Standard Pickup Trucks" → pickup, "Midsize Cars" → sedan; anything unmatched → sedan). The client shows a small bundled side-view image per body type (`client/src/assets/cars/<bodyType>.svg`, realistic flat-shaded, transparent background, drawn for this app). No per-car photos: no external image service, nothing to credit.
- Upstream (free, no key; verified live 2026-12-06 with `Accept: application/json`): `https://www.fueleconomy.gov/ws/rest/vehicle/menu/{year|make|model|options}`, `.../vehicle/<id>` (`comb08`, `city08`, `highway08`, `fuelType`, `VClass`, `year`, `make`, `model`; numbers arrive as strings), `.../fuelprices` (e.g. `regular: "3.64"`). A single option arrives as an object, not an array; normalise to an array.

- [ ] **Step 1: Write the failing tests** (axios stubbed with fixtures):
  ```ts
  test('GET /api/vehicles/models returns menu items for year and make', async () => {});
  test('options normalises a single-object menuItem into an array', async () => {});
  test('GET /api/vehicles/48904 maps comb08 "36" to mpg 36 and builds the label "2025 Toyota Sienna 2WD"', async () => {});
  test('GET /api/fuel-prices parses strings to numbers', async () => {});
  test('menus are cached 7 days, vehicle records 30 days, fuel prices 12 hours', async () => {});
  test('bodyTypeFromClass maps minivan, SUV, pickup, van, wagon and car classes, and defaults to sedan', () => {});
  test('missing year or make returns 400; upstream failure returns 503', async () => {});
  ```
- [ ] **Step 2:** Run `cd server && npm test -- vehicles`. Expected: FAIL.
- [ ] **Step 3:** Implement with an in-memory TTL cache.
- [ ] **Step 4:** Run `npm test && npm run typecheck`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(server): car lookup and fuel prices from fueleconomy.gov`.

### Task 23: Explore map with park pins

**Files:**
- Create: `client/src/components/ParksMap.tsx`, `client/src/components/ParksMapView.tsx`, `client/src/components/ParksViewToggle.tsx`, `client/src/components/MapLoadBoundary.tsx` (moved out of `TripRouteMap.tsx`)
- Modify: `client/src/App.tsx` (route `/map`), `client/src/pages/Parks.tsx` (List / Map segmented control linking `/` and `/map`), `client/src/components/TripRouteMap.tsx` (import `MapLoadBoundary`). `client/src/queries/parks.ts` needs no change: `Park.geolocation` is already exposed.

**Interfaces:**
- Consumes: the Google map setup from Task 12 (`GoogleMapsProvider`, `MapCanvas`); `Park.geolocation`.
- Produces: `<ParksMap parks={Park[]} selectedIds={string[]} onToggle={(parkId: string) => void} />`: one `AdvancedMarker` pin per park with coordinates; selected pins show their pick order; tapping a pin opens a bottom card (name, state, photo, Add/Remove). Parks without coordinates are listed under the map as "Not on the map".

Display component: no unit test for the map itself (Google's script does not load in jsdom). One page test with `ParksMap` mocked.

- [ ] **Step 1: Write the failing test** in `client/__tests__/Parks.integration.tsx`:
  ```ts
  test('/map renders ParksMap with current parks and selected ids, and the List control returns to /', async () => {});
  ```
- [ ] **Step 2:** Run `cd client && npm test -- Parks`. Expected: FAIL.
- [ ] **Step 3:** Implement. List / Map is a two-option segmented control floating over the map; `/map` is also a tab in Task 20's tab bar.
- [ ] **Step 4:** Run `npm test && npm run typecheck && npm run build`. Expected: PASS. Check pins and the bottom card at 390 px.
- [ ] **Step 5: Commit** `feat(client): explore parks on a map with pins`.

---

## Phase 3: Trip editing and offline trips (client)

### Task 14: Trip list endpoint (MongoDB)

**Files:**
- Modify: `server/src/models/tripSchema.ts` (`timestamps: true`), `server/src/services/tripsService.ts` (add `listTrips`), `server/src/controllers/tripsController.ts`, `server/src/routes/tripsRouter.ts`, `server/src/types.ts`
- Test: `server/__tests__/trips.integration.ts`

**Interfaces:**
- Consumes: `Trip` (Task 10).
- Produces in `types.ts`: `Trip` gains `createdAt: string`, `updatedAt: string`. `TripSummary { tripId: string; startDate: string; endDate: string; parkCount: number; updatedAt: string }`.
- Produces: `TripsService.listTrips(limit: number): Promise<TripSummary[]>`, newest `updatedAt` first. `GET /api/trips?limit=` (default 20, max 100) returns `{ success: true, data: { trips: TripSummary[] } }`.

All trip data and settings live in MongoDB. There are no accounts, so the list shows every trip in the database; that suits a personal tool.

- [ ] **Step 1: Write the failing tests:**
  ```ts
  test('GET /api/trips lists summaries newest first with date range and park count', async () => {});
  test('GET /api/trips caps limit at 100 and rejects non-numbers with 400', async () => {});
  test('GET /api/trips returns an empty list when there are no trips', async () => {});
  ```
- [ ] **Step 2:** Run `cd server && npm test -- trips`. Expected: the new tests FAIL.
- [ ] **Step 3:** Implement `listTrips` with a projection (`tripId tripDetails.date tripDetails.parkDetails.parkId updatedAt`) and `.sort({ updatedAt: -1 }).limit(limit)`; build summaries from it.
- [ ] **Step 4:** Run `npm test && npm run typecheck`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(server): trip list endpoint`.

### Task 15: Edit trips and list saved trips

**Files:**
- Modify: `client/src/api/TripsApi.ts`, `client/src/queries/trips.ts`, `client/src/contexts/TripDraftContext.tsx`, `client/src/pages/Trips.tsx`, `client/src/pages/Parks.tsx`
- Create: `client/src/components/TripList.tsx`, `client/__tests__/Trips.integration.tsx`

**Interfaces:**
- Consumes: `GET /api/trips` (Task 14); `PUT /api/trips/:tripId` (Task 5); `GET /api/trips/:tripId/route` (Task 10); `Trip`, `StoredRoute`, `TripRoute`, `VehicleSettings` (Task 10).
- Produces:
  - `queries/trips.ts`: `useTrip(id)`, `useTripRoute(id, enabled)` (the live route, fetched fresh each time a stored trip opens online), `useTripList()` (`TripSummary[]`), `useSaveTrip()` (PUT when editing, else POST; passes `routeForSave`, a `StoredRoute`, and `vehicle`; invalidates `['trips']`). In-memory cache only; nothing is written to browser storage.
  - `useTripDraft()`: `editingTripId: string | null`, `startEditing(trip: Trip, liveRoute?: TripRoute): void` (loads selections and vehicle; the route is the stored `StoredRoute` plus the live route the itinerary fetched), `stopEditing(): void`. A failed save leaves the draft as it was. Saving without replanning sends the stored route again; a trip with no stored route saves with none.

- [ ] **Step 1: Write the failing tests** in `Trips.integration.tsx`, rendering through `ApiProvider` stubs as `Parks.integration` does (Task 24):
  ```ts
  test('edit trip: Edit loads selections, Save calls PUT and returns to the itinerary', async () => {
    // render App at /trips/trip-1; click "Edit trip"; expect /parks with 5 selected;
    // click "Save changes"; expect the stub's updateTrip('trip-1', expect.objectContaining({ parkSelections })) and itinerary shown
  });
  test('save failure keeps the selections and shows an error with Retry', async () => {
    // the stub's updateTrip rejects with a 500; expect 5 still selected and "Couldn't save your trip. Try again." shown
  });
  test('bare /trips lists trips from GET /api/trips newest first and links to each', async () => {});
  test('bare /trips with no trips shows "No trips yet" and a link to /parks', async () => {});
  test('edit trip: Edit passes the live route fetched on open, and Save sends the stored route fields only', async () => {});
  test('a trip saved with no stored route lists its parks with no map, and saves after an edit', async () => {});
  test('a park with null forecast shows "Forecast available within 7 days of your visit"', async () => {});
  test('client code never touches localStorage', async () => {
    const spy = jest.spyOn(Storage.prototype, 'setItem');
    // run the edit flow
    expect(spy).not.toHaveBeenCalled();
  });
  ```
- [ ] **Step 2:** Run `cd client && npm test -- Trips`. Expected: FAIL.
- [ ] **Step 3:** Implement. On `Parks`, when `editingTripId` is set, the button reads "Save changes" and saves through `useSaveTrip()` (PUT); otherwise "Create trip". Either button is enabled at 1 or more selected parks; remove "Please select at least 5 parks." and show the counter as "<n> parks selected" ("1 park selected" at one) instead of "<n>/5". The itinerary shows rain chance (`%`) and the NWS icon (`<img alt={weather}>`); all-null forecasts show the exact copy. Bare `/trips` renders `TripList` instead of today's redirect or error.
- [ ] **Step 4:** Run `npm test && npm run typecheck`. Expected: all pass, including the existing `Parks.integration` tests, with their `0/5` and `1/5` counter checks updated to the new copy.
- [ ] **Step 5: Commit** `feat(client): edit trips and saved trip list`.

---

## Phase 4: Export

### Task 16: GPX and calendar builders

**Files:**
- Create: `client/src/lib/exportTrip.ts`, `client/__tests__/exportTrip.test.ts`
- Modify: `client/src/types.ts` (add `Place`, `PlannedDay`, `TripRoute`), `client/package.json` and lockfile (add `ics`), `client/jest.config.js` (map `nanoid` to its CommonJS build)

**Interfaces:**
- Consumes: `TripDay` (Task 2), `Place` and `TripRoute` (Task 10, copied into `client/src/types.ts`).
- Produces: `toGpx(stops: { parkId: string; name: string; lat: number; lon: number }[]): string`, `toIcs(trip: TripDay[], tripId: string): string`, `buildGoogleMapsUrls(i: { start: LatLon; end: LatLon; days: LatLon[][] }): string[]`.

GPX 1.1: `<gpx version="1.1" creator="Trailblzrs" xmlns="http://www.topografix.com/GPX/1/1">`, one `<wpt lat lon>` with `<name>` per stop in the given order (visit order), and no `<trk>`: the route line comes from Google's Routes API, and Google's terms bar exporting it (`docs/decisions/2026-12-06-gpx-stops-only.md`). Names are XML-escaped (`& < > " '`). Open in Google Maps: `https://www.google.com/maps/dir/?api=1&origin=<lat>,<lon>&destination=<lat>,<lon>&waypoints=<lat>,<lon>%7C<lat>,<lon>&travelmode=driving`, which needs no key. A link holds at most 3 waypoints and 2,048 characters. A trip of 3 parks or fewer makes one link; a longer trip makes one link per day, and a day with more than 3 stops splits in two, and a half still over 3 waypoints splits again. A day's link starts at the previous day's last stop, and day 1 starts at the start point. The rule is in Task G10 of `docs/superpowers/plans/2026-12-06-google-maps-migration.md`. ICS: `VCALENDAR` with `PRODID:-//Trailblzrs//EN`, one all-day `VEVENT` per day (`DTSTART;VALUE=DATE:20261206`, `DTEND` the next day), `SUMMARY` = park names joined by `, `, `UID` = `<tripId>-<yyyymmdd>@trailblzrs`, CRLF line endings.

- [ ] **Step 1: Write the failing tests:**
  ```ts
  test('toGpx writes one waypoint per stop in the given order and no track', () => {});
  test('toGpx writes each stop as lat and lon attributes', () => {
    // { lat: 37.8651, lon: -119.5383 } -> <wpt lat="37.8651" lon="-119.5383">
  });
  test('toGpx XML-escapes a park name', () => { /* 'Sequoia & Kings Canyon' -> 'Sequoia &amp; Kings Canyon' */ });
  test('toIcs emits one all-day event per day with next-day DTEND and CRLF', () => {});
  test('toIcs DTEND rolls over month end', () => { /* 2026-12-31 -> 20270101 */ });
  test('buildGoogleMapsUrls makes one link for 3 parks or fewer, and one per day for a longer trip', () => {});
  test('buildGoogleMapsUrls splits a day of more than 3 stops, and no link has more than 3 waypoints or 2,048 characters', () => {});
  ```
- [ ] **Step 2:** Run `npm test -- exportTrip`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run it. Expected: PASS.
- [ ] **Step 5: Commit** `feat(client): GPX and calendar export builders`.

### Task 17: Export menu with native share

**Files:**
- Create: `client/src/components/ExportMenu.tsx`, `client/__tests__/ExportMenu.test.tsx`
- Delete: `client/src/components/ExportButton.jsx` (or its `.tsx` after Task 2)
- Modify: `client/src/pages/Trips.tsx`

**Interfaces:**
- Consumes: `toGpx`, `toIcs`, `buildGoogleMapsUrls` (Task 16); `Park.geolocation` for stop coordinates, mapped to `{ lat: latitude, lon: longitude }`.
- Produces: `<ExportMenu tripId={string} trip={TripDay[]} route?={TripRoute} stops={{ parkId: string; name: string; lat: number; lon: number }[]} />` with buttons "Share trip", "Download GPX" (any trip with stops), "Add to calendar" and "Open in Google Maps" (only when `route`, the live route, is loaded, so it is hidden offline and while the route loads; a long trip shows one link per day). File names `trailblzrs-<startDate>.gpx` and `.ics`.

- [ ] **Step 1: Write the failing tests:**
  ```ts
  test('Share uses navigator.share with the trip link', async () => {});
  test('Share without navigator.share copies the link and shows "Link copied"', async () => {});
  test('Download GPX shows for a trip with stops and no live route', async () => {});
  test('Open in Google Maps shows only when the live route is loaded', async () => {});
  test('cancelling the share sheet (AbortError) shows no error', async () => {});
  ```
- [ ] **Step 2:** Run `npm test -- ExportMenu`. Expected: FAIL.
- [ ] **Step 3:** Implement. Download through `Blob` plus `URL.createObjectURL` and a temporary `<a download>`; revoke the URL afterwards.
- [ ] **Step 4:** Run `npm test && npm run typecheck`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(client): export menu with share link, GPX and calendar`.

---

## Phase 5: PWA

### Task 18: Installable, offline app shell

**Files:**
- Modify: `client/vite.config.ts`, `client/index.html`, `client/src/main.tsx`
- Create: `client/public/icons/icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `apple-touch-icon.png` (180), `client/src/components/UpdatePrompt.tsx`

**Interfaces:**
- Produces: the manifest and service worker served at the site root.

No unit tests (PWA config is excluded by the testing strategy); verification is a build check plus a Lighthouse run.

- [ ] **Step 1:** Before configuring, read the current `vite-plugin-pwa` docs (vite-pwa-org.netlify.app) and confirm the option names used below against them.
- [ ] **Step 2:** Add `vite-plugin-pwa`. Config: `registerType: 'prompt'`; manifest `name: 'Trailblzrs'`, `short_name: 'Trailblzrs'`, `display: 'standalone'`, `start_url: '/'`, `theme_color` and `background_color` from the Task 19 tokens (use a neutral placeholder until then), the three icons. Workbox: `navigateFallback: '/index.html'`, `navigateFallbackDenylist: [/^\/api\//]`, runtime caching for `https://www.nps.gov/` images with `CacheFirst`, `maxEntries: 200`, `maxAgeSeconds: 2592000`; `GET /api/trips` and `GET /api/trips/<id>` with `NetworkFirst`, `networkTimeoutSeconds: 4`, cache `trips`, `maxEntries: 50`. The service worker never caches Google-backed responses: `GET /api/geocode*`, `POST /api/plan` and `GET /api/trips/<id>/route` match no runtime-caching rule, so a route is never kept (`docs/decisions/2026-12-06-google-content-not-stored.md`).
- [ ] **Step 3:** `index.html`: `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">`, `apple-touch-icon` link, `apple-mobile-web-app-capable`, `apple-mobile-web-app-status-bar-style` `default`, `theme-color`.
- [ ] **Step 4:** `UpdatePrompt` uses the plugin's `useRegisterSW` from `virtual:pwa-register/react`: shows "New version available" with a "Reload" button when `needRefresh`.
- [ ] **Step 5:** Offline reading. After `TripList` loads online, prefetch each listed trip once in the background with `queryClient.prefetchQuery` (at most 10, one at a time) so the service worker caches it. In `Trips.tsx`, when a trip loads while `onlineManager.isOnline()` is false, show "Offline: showing the last copy loaded on this device"; when the trip query has no data and failed either while `onlineManager.isOnline()` is false or with a network error, meaning no response from the server (on Wi-Fi with no internet the browser still reports online; `useTrip` uses `networkMode: 'offlineFirst'` and `retry: false`, so an uncached trip fails once instead of pausing), show "This trip hasn't been opened on this device yet. Connect to load it." Add the offline cases to `client/__tests__/Trips.integration.tsx` with `onlineManager.setOnline(false)`, plus a rejected request with no response while online, and a rejected request with a response, which still shows the load error, (Query v5 ignores `navigator.onLine` after boot; Task 24 syncs it once in `main.tsx`), reset with `setOnline(true)` in `afterEach`, and the `ApiProvider` stub resolving or rejecting; run `npm test -- Trips` and expect PASS.
- [ ] **Step 6: Verify.** Run `cd client && npm run build && ls dist | grep -E 'manifest.webmanifest|sw.js'`. Expected: both listed. Then serve the built client (`cd .. && npm run build && npm start`, or `npx vite preview` in `client/` with the API reachable) and drive headless Chrome over the DevTools protocol. Expected: `Page.getInstallabilityErrors` and the manifest errors are empty; the service worker is active and controls the page; `/api/trips/<id>` is in the `trips` cache after the trip list loads and no `/route` entry is; with the server stopped, reloading a trip opened earlier serves the itinerary, and an `offline` event on the window shows the offline note. Lighthouse 12 dropped its PWA category, so there is no Lighthouse audit.
- [ ] **Step 7: Commit** `feat(client): installable PWA with offline app shell`.

---

## Phase 6: Redesign to the approved sketch

The approved design is `docs/design/ui-sketch.html` (owner-approved 2026-12-06): realistic and simple, photo-led, light. It is the source of truth for layout, hierarchy, colour, type and copy; open it in a browser next to the running app. The `ui-ux-pro-max` skill is required for UI work; the sketch wins where they differ. No tests in this phase except the ones listed; each task verifies visually at 375 px (iPhone SE), 390 px (iPhone 15) and 1280 px widths against the sketch.

### Task 19: Design tokens, font and base styles

**Files:**
- Create: `client/src/styles/tokens.css`, `client/src/styles/base.css`
- Delete: `client/src/index.css`
- Modify: `client/src/main.tsx` (imports), `client/package.json` (`@fontsource/plus-jakarta-sans`), `client/vite.config.ts` (manifest colours)

- [ ] **Step 1:** `tokens.css`, values copied from the sketch's `:root`:
  - Colour: `--ink: #111412`, `--ink-2: #3B403D`, `--muted: #8A908C`, `--line: #ECECE8`, `--bg: #F6F6F3`, `--surface: #FFFFFF`, `--accent: #FF6B2C` (fills, pins, selection), `--accent-ink: #E0561B` (buttons with white text), `--accent-soft: #FFF0E8`, `--alert: #D9435F`, `--alert-soft: #FDECEF`.
  - Radius: `--r-md: 18px` (form cards), `--r-lg: 28px` (photo cards), pills `999px`.
  - Shadow: `--shadow: 0 1px 2px rgba(17,20,18,.04), 0 10px 30px rgba(17,20,18,.08)`.
  - Spacing on a 4 px scale (`--space-1` 4 px to `--space-8` 32 px); screen gutter 20 px.
  - Type: `--font: "Plus Jakarta Sans", -apple-system, system-ui, sans-serif`; titles 800 weight with `-0.03em` tracking (24–30 px), section heads 19 px/800, body 15 px/500, captions 12–13 px.
  - Dark mode under `prefers-color-scheme: dark`: `--bg #0E100F`, `--surface #1A1D1B`, `--ink #F2F3F1`, `--line #2A2E2B`; accent unchanged.
- [ ] **Step 2:** Self-host Plus Jakarta Sans weights 400, 500, 600, 700, 800 via `@fontsource/plus-jakarta-sans` (no Google Fonts request at runtime).
- [ ] **Step 3:** `base.css`: modern reset, `font-family: var(--font)`, `body` background `--bg`, padding with `env(safe-area-inset-*)`, `:focus-visible` 2 px `--accent-ink` ring, buttons and links at least 44 by 44 px, `prefers-reduced-motion` disables transitions.
- [ ] **Step 4:** Contrast check (WCAG AA): white on `--accent-ink`, `--ink` on `--bg`, `--muted` on `--surface` (captions only, 12 px+ at 4.5:1; darken `--muted` if it fails), white text over photo gradients. Adjust token values until every pair passes and note any change in the PR.
- [ ] **Step 5: Verify.** Run `npm run build && npm test`. Expected: pass.
- [ ] **Step 6: Commit** `style(client): design tokens, Plus Jakarta Sans and base styles`.

### Task 20: Rebuild the screens to the sketch

**Owner decisions on the sketch's six gaps** (issue #33, "Approve all six"; `docs/decisions/2026-12-06-sketch-gaps.md`): there is no "Sunny this week" chip and no Explore weather, so no forecast list is needed; picked-park tray photos come from `useParksByIds`; the map stays as Task 23 built it and there is no "Near me", so no `distance.ts` and no Nearest sort; the hero card has no heart; My trips shows each trip's date range instead of a name, and the car pill uses the vehicle stored on the trip; the greeting is "Where to?" with no name. Where the steps below and the sketch show otherwise, these decisions win.

**Delivery:** four pull requests, each under its own child issue of #124: 20a shared pieces, Stylelint and decisions; 20b Explore and Map; 20c Plan; 20d Itinerary and My trips.

**Files:**
- Modify: `client/src/App.tsx` (routes and tab bar), every component in `client/src/components/` and every page in `client/src/pages/`, `client/src/styles/base.css` (`@layer base`) and `client/src/styles/tokens.css` (Stylelint notation), `client/vite.config.ts` (CSS options), root `package.json` (Stylelint and `lint` script)
- Create: `<Name>.module.css` beside each component and page that lacks one (Task 11 added `Plan`, `CarPicker` and `StartPointPicker`), and `.stylelintrc.json` at the repo root
- Create: `client/src/lib/tripLabel.ts`, `client/__tests__/tripLabel.test.ts`, `client/src/components/icons.tsx`, `client/src/components/TabBar.tsx`, `client/src/components/TripTray.tsx`, `client/src/components/PhotoCard.tsx`, `client/src/components/CarImage.tsx`, `client/src/assets/cars/{minivan,suv,pickup,van,wagon,hatchback,sedan,coupe}.svg`

**Interfaces:**
- Consumes: the query hooks in `client/src/queries/` and `useTripDraft()` (Task 24). Explore search, chips and sort read and write URL search params.
- Produces: `icons.tsx` line icons (1.8 px stroke, `currentColor`, `aria-hidden` by default): `IconSearch`, `IconSliders`, `IconPlus`, `IconCheck`, `IconPin`, `IconCalendar`, `IconSun`, `IconDrop`, `IconWind`, `IconRain`, `IconAlert`, `IconShare`, `IconEdit`, `IconNavigate`, `IconHome`, `IconMap`, `IconRoute`, `IconBag`, `IconBack`, `IconCloudOff`, `IconCar`, `IconUsers`, `IconFuel`, `IconClock`, `IconSwap`.
- Produces: `<TabBar />` floating dark pill (Home `/`, Map `/map`, Plan `/plan`, Trips `/trips`), active tab white circle; hidden on screens that show a bottom action instead.
- Produces: `<TripTray selected={ParkSelection[]} parks={Park[]} />` dark floating tray on Explore: up to 3 stacked park photo avatars, "<n> parks picked" ("1 park picked" at one), and "Plan trip" (enabled at 1+).
- Produces: `<PhotoCard image credit title subtitle badge? action? height />` photo with bottom gradient `rgba(0,0,0,0)→rgba(0,0,0,.65)`, white text, frosted-glass pills (`backdrop-filter: blur(14px)`, white 22% fill).
- Produces: `<CarImage bodyType={BodyType} />` small side-view image from `assets/cars`, 92 by 44 px in the car card.

- [ ] **Step 1: Styling setup.**
  - `client/vite.config.ts`: `css.devSourcemap: true` (Vite 6's name; Vite 8 calls it `dev.sourcemap`, vite.dev/config/shared-options), `css.modules.localsConvention: 'camelCaseOnly'`, and `css.modules.generateScopedName` giving file-and-class names in dev and the default hash in build.
  - `base.css`: wrap its rules in `@layer base`.
  - Add `stylelint` and `stylelint-config-standard` as root dev dependencies. Stylelint 18 needs Node `^22.22.2 || ^24.15.0 || >=26.0.0`; the `check` job runs on `ubuntu-26.04`, which ships Node 24.22.3. `.stylelintrc.json` extends `stylelint-config-standard`; sets the top-level `referenceFiles` to `["client/src/styles/tokens.css"]`; turns on `color-no-hex` and `no-unknown-custom-properties`; sets `property-no-vendor-prefix` to `[true, { "ignoreProperties": ["-webkit-text-size-adjust"] }]`, because iOS Safari supports only the prefixed property; sets `selector-pseudo-class-no-unknown` to ignore `:global`, which the map modules use for Google's `.gm-style` class; and has an `overrides` entry that turns `color-no-hex` off for `tokens.css`. Class names in modules are kebab-case; `camelCaseOnly` exposes them as camelCase.
  - Run `npx stylelint "client/src/**/*.css" --fix` once. It rewrites Task 19's `tokens.css` to the standard config's notation (`#fff`, `rgb(17 20 18 / 4%)`, blank-line rules for custom properties); after it, lint passes with no errors. New CSS uses the same notation, so the PhotoCard gradient ends at `rgb(0 0 0 / 65%)`.
  - Root `lint` script: `eslint ... && stylelint "client/src/**/*.css"`.
  - `client/src/vite-env.d.ts` and `vite/client` in `tsconfig.json` already type `*.module.css`, and `client/jest.config.js` already maps it through `identity-obj-proxy`; neither changes.

Screen by screen (match the sketch; copy as written there):
- [ ] **Step 2: Explore (`/`).** "Where to?" greeting header, pill search with dark filter button that opens a sheet with state, visit date and sort (Name, Most activities), a chip row with "All", a "Featured" hero `PhotoCard` (360 px, add/check button), "Near your route" becomes "More parks": horizontal mini cards (160 by 190 px photos) from the same page, and `TripTray` docked at the bottom with the park photos from `useParksByIds`. The hero and mini cards carry no weather and no heart.
- [ ] **Step 3: Map (`/map`, Task 23's `ParksMap`).** Full-bleed map, search and List/Map segmented control floating on top; picked parks as 46 px circular photo pins (`AdvancedMarker`) with an orange ring and their order number; other parks as small dark dots; tapping a pin raises the peek card (photo, name, state, alert count, add button). Map colours come from the Map ID's style in the Cloud console, not from CSS. Google's logo and terms link stay visible.
- [ ] **Step 4: Plan (`/plan`).** Back button and title; "Route" grouped card (start with "Current" location action, leave-on date), Round trip / One-way segmented control, daily-drive slider; "Your car" card with `CarImage`, name, class and trim, "Change"; three spec tiles (combined mpg, fuel type, US average gas price); travelers stepper; dark estimate card (big total cost, then gallons, per person, days and parks); full-width "Plan my route" button docked at the bottom.
- [ ] **Step 5: Itinerary (`/trips/:tripId`).** 300 px cover photo (first park's image) under a transparent status bar, frosted back and share buttons, the date range as the title, with park count and the start place under it (the start place comes from the live route and is left out while it is not loaded), over the photo; content sheet with 28 px top radius overlapping the cover; stats strip (miles, driving hours, fuel); route map (Task 12); day pills; timeline: dashed drive legs with car icon and "time · miles", stop cards with 72 px photo, day label and weather row; alert notes in `--alert-soft`; weather swap tips in `--accent-soft`; dark bottom tray with Edit and Share trip (Task 17 menu).
- [ ] **Step 6: Trips (`/trips`).** Title with count and add button; Upcoming / Past chips; full-width photo trip cards (210 px; the third and later at 150 px) titled with the date range ("Dec 7 – 12"), with "In <n> days" and, when the trip stores a vehicle, a car pill with its name; offline note. The photo is the first park's, the pill comes from the trip loaded with `useTrip`. A card shows no miles, because a trip stores none. Tests: `test('formatDateRange shows "Dec 7 – 12" within a month and "Dec 28 – Jan 3" across months', ...)`, `test('daysUntil counts whole days from today and is negative for past trips', ...)` and a My trips test that a card shows the date range and the stored vehicle's name.
- [ ] **Step 7:** Draw the eight `assets/cars/*.svg` side views in the sketch's style (flat-shaded silver body, dark glass, tyres with grey rims, soft ground shadow, transparent background, `viewBox="0 0 120 56"`). The minivan is the one in the sketch.
- [ ] **Step 8:** Park photos use the NPS image already stored per park, `loading="lazy"`, `alt` = park name, and the NPS credit (`imageCredit`, Task 7) shown on park detail. Parks without an image get a neutral `--line` background with the park name.
- [ ] **Step 9:** Replace every emoji in JSX with an icon from `icons.tsx` or plain text. Desktop (1024 px+): content max width 1200 px, Explore cards in a 3-column grid, the tab bar becomes a top bar.
- [ ] **Step 10: Verify.** Run `npm run typecheck && npm test && npm run build`. Expected: pass. Update existing tests that query by emoji or old copy to query by role and name. Screenshot each screen at 375, 390 and 1280 px next to the sketch and attach them to the PR. `npm run lint` passes, including Stylelint.
- [ ] **Step 11: Commit** `style(client): rebuild screens to the approved sketch`.

### Task 21: Accessibility and UX audit, README

**Files:**
- Modify: whatever the audit flags, `README.md`

- [ ] **Step 1:** Run a Lighthouse accessibility audit on Explore, Map, Plan, Itinerary and Trips. Expected: no failing audits. If Vercel's `web-design-guidelines` skill is installed, run it over `client/src` too.
- [ ] **Step 2:** Keyboard and screen reader pass: every action reachable by Tab with a visible focus ring; segmented controls are radio groups; pins and photo cards have accessible names; text over photos keeps AA contrast via the gradient.
- [ ] **Step 3:** Fix the findings; run `npm test && npm run build`. Expected: pass.
- [ ] **Step 4:** Update `README.md`: features as built, screenshots from Task 20, TypeScript stack, scripts, env vars (`MONGODB_URI`, `NPS_API_KEY`, `GOOGLE_MAPS_SERVER_KEY`, `VITE_GOOGLE_MAPS_BROWSER_KEY`, `VITE_GOOGLE_MAPS_MAP_ID`), PWA install steps for iOS (Share, then Add to Home Screen) and Android, and data credits (NPS photos and data, NWS, fueleconomy.gov, Google Maps Platform). The README links the Terms of Use and Privacy Policy pages (`/terms`, `/privacy`), which Task G11 of `docs/superpowers/plans/2026-12-06-google-maps-migration.md` adds and which incorporate Google's terms. Turn the Roadmap into the feature list. Git history stays untouched.
- [ ] **Step 5: Commit** `chore: accessibility fixes and README update`.

---

TL;DR: 24 tasks (0–23) in parallel waves. Repo workflow and TypeScript first, then backend, the road-trip planner with car picker and maps, editing and offline, GPX and calendar export, PWA, and the redesign to the approved photo-led sketch (`docs/design/ui-sketch.html`) last; every behaviour change starts with a failing test.
