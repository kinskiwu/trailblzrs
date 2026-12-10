# Accounts, architecture cleanup and UX polish: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Family accounts with per-user trips, a hand-wired server with one error path and bounded upstream calls, and thirteen UX fixes.

**Architecture:**
- **Server:** `server/src/index.ts` is the only place real objects are built. Every service and controller takes all its dependencies through the constructor, with no defaults. Express 5 sends every thrown error to one middleware.
- **Accounts:** Better Auth runs inside Express and keeps users and sessions in MongoDB, with an `httpOnly` cookie. `requireSession` guards every `/api` route except auth and health.
- **Client:** calls the auth endpoints through an `AuthApi` class, like the other API classes, and gates the app on the session.

**Tech Stack:**
- Client: React 19, Vite 6, TanStack Query 5, CSS Modules, Jest with Testing Library.
- Server: Express 5, Mongoose 8, `better-auth`, `@better-auth/mongo-adapter`, `express-rate-limit`, `p-limit`, Jest with supertest, `mongodb-memory-server`.

**Spec:** `docs/superpowers/specs/2026-12-06-accounts-architecture-ux-design.md`. Read it with this plan. Where the plan is silent, the spec decides.

## Global Constraints

- **Order:** run Tasks 0–3 first. Then the Google Maps migration lands, from the Google section of `docs/superpowers/specs/2026-12-06-finish-trailblzrs-design.md` (merged in PR #145). Then Tasks 4–16. Decisions: `docs/decisions/2026-12-06-family-accounts.md`. Audit IDs (H1–L8) refer to `docs/audits/2026-12-06-architecture-audit.md`. Do not edit that spec file.
- **Server DI:** services and controllers take every dependency through the constructor, with no default values. Only `server/src/index.ts` and `server/scripts/*` build real ones. No module reads `process.env`, calls `getEnv()` or throws at import.
- **Client DI:** the API classes keep their `http = axios` constructor default, unchanged. `ApiProvider` supplies them.
- **Storage rule:** "Trailblzrs client code stores no data in localStorage, sessionStorage or IndexedDB. The service worker's Cache Storage and Workbox's own cache metadata are allowed."
- **Errors:** every API error body is `{ success: false, message, details }`. A 500 carries no internal text.
- **Limits:**
  - Trip `parkSelections` at most 30.
  - Plan `parkIds` at most 25, per the Google spec.
  - Trip `name` at most 60 characters, trimmed; an empty name counts as no name.
  - Parks `limit` clamped to 1–24.
  - Throttle queues capped at 50.
  - Forecast concurrency 4 per save.
  - Upstream timeout 8,000 ms.
- **Rate limits per user per minute:** `/api/geocode*` 60, `/api/plan` 20, `GET /api/trips/:tripId/route` 20, trip writes (`POST` and `PUT /api/trips`) 30. Over the limit returns 429 with `standardHeaders: 'draft-8'`.
- **Session:** `session.expiresIn` is 30 days (2,592,000 s). `emailAndPassword: { enabled: true, disableSignUp: true }`. Passwords are 8–128 characters.
- **Dev user:** `dev@trailblzrs.test`, password from `DEV_USER_PASSWORD`. `seed:dev` refuses when `NODE_ENV=production`.
- **Copy, verbatim:**
  - "Where to, <first name>?"
  - "Search national parks"
  - "Gas · US avg"
  - "Accounts are added by your family's admin. Forgot your password? Ask them to reset it."
  - "Couldn't sign out. Try again when you're online."
  - "No forecast yet. NWS forecasts cover about the next 7 days."
  - "Trip name"
  - "Saved"
  - "Save <park name>" (heart label)
- **Tap targets** at least 44 × 44 px. Colours come from `client/src/styles/tokens.css`. UI work uses the `ui-ux-pro-max` skill.
- **Repo workflow:**
  - One issue and one draft PR per task, with the PR template filled in and no labels.
  - Commits all lowercase except identifiers, with no attribution lines.
  - Gate files go in their own PR: `AGENTS.md`, `CLAUDE.md`, `.agent-safeguards.toml`, `.github/workflows/`. Tasks 0 and 2 are gate PRs.
  - Every client UI PR commits 390 and 1280 px before and after screenshots under `docs/screenshots/<issue>/`.
  - Before adding a helper, check for an existing package and say what was checked in the PR.
- **Done** for every task: `npm run lint` at the root, plus `npm test` and `npm run typecheck` in `client/` and `server/`, all pass. The PR's required checks also pass.

## Review Focus

1. **A session expires mid-use (401 on save):** the sign-in screen shows, and after signing in the unsaved trip draft is still there. Test in Task 10.
2. **Opening a shared trip link while signed out:** after sign-in, the same trip opens, not the home page. Test in Task 10.
3. **Search text with regex characters,** such as `St. Mary's (`: it returns matches or an empty list, never a 500. Test in Task 6.
4. **NPS down when the catalog is empty at startup:** the server still starts, `GET /api/parks` returns 503 with the JSON envelope, and the next daily sync retries. Test in Task 6.
5. **Toggling a heart offline or on a failed request:** the heart reverts and the error is announced. Test in Task 11.

---

### Task 0: Rule rewording (gate PR)

**Files:** Modify `AGENTS.md`: the architecture paragraph on server services, and the storage rule line. `CLAUDE.md` mirrors `AGENTS.md`: the `sync-claude-md` pre-commit hook regenerates it. Commit both files, and do not hand-edit `CLAUDE.md`.

**Interfaces:** Produces the two rules quoted under Global Constraints, worded as the spec's section 3 and "Browser-storage rule" give them.

- [ ] **Step 1:** Replace "A service defaults each one to the real model, HTTP client or config value, as `TripsService(tripModel = Trip)` and `ParksService(apiClient = axios, apiKey = API_KEY, parkModel = Park)` do, and the routers in `server/src/routes/` build the real instances" with: "Services and controllers take every dependency through the constructor, with no defaults; only `server/src/index.ts` and `server/scripts/` build real ones, and routers are factories that receive their controller."
- [ ] **Step 2:** Replace the line "Client code never uses `localStorage`, `sessionStorage` or IndexedDB." with the storage rule from Global Constraints.
- [ ] **Step 3:** Leave the Google and API-key lines untouched; the Google spec owns them. Run `npm run lint`. Commit `docs: reword di and storage rules`. Open a draft PR.

### Task 1: Composition root and test seams (M1, H3 part 2)

**Files:**
- Create: `server/src/config/loadConfig.ts`, `server/__tests__/loadConfig.test.ts`, `server/__tests__/support/stubs.ts`, `server/__tests__/support/buildTestApp.ts`.
- Delete: `server/src/config/dotenvConfig.ts`.
- Modify:
  - `server/src/index.ts`, `server/src/app.ts`, `server/src/config/dbConfig.ts`;
  - `server/src/routes/*.ts`;
  - every class constructor in `server/src/services/*.ts` and `server/src/controllers/*.ts`;
  - `server/src/services/tripBuilder.ts` (`TripBuilderDeps` loses defaults);
  - every `server/__tests__/*.integration.ts` and `*.test.ts` that patches prototypes or builds the app.

**Interfaces:**
- Produces:
  ```ts
  export interface Config { mongodbUri: string; npsApiKey: string; geoapifyApiKey?: string; osrmUrl: string; clientOrigin?: string; port: number; isProduction: boolean }
  export class ConfigError extends Error { constructor(public readonly missing: string[]) }
  export function loadConfig(env: Record<string, string | undefined>): Config
  export interface AppRouters { parks: Router; forecast: Router; trips: Router; vehicles: Router; plan: Router }
  export interface AppDeps { routers: AppRouters; clientDist?: string }
  export const createApp: (deps: AppDeps) => Express
  export const connectDB: (uri: string) => Promise<mongoose.Connection>
  // routers: createParksRouter(c), createForecastRouter(c), createTripsRouter(c), createVehiclesRouter(c), createPlanRouter(plan, geocode); no default exports
  // test support: buildTestApp(routers: Partial<AppRouters>, options?: Partial<Omit<AppDeps, 'routers'>>): Express  (missing routers become empty Router(); from Task 7 the default auth is signedInAuth)
  ```

- [ ] **Step 1: Write failing tests.**
  - In `loadConfig.test.ts`:
    - `loadConfig({})` throws a `ConfigError` whose `missing` equals `['MONGODB_URI', 'NPS_API_KEY']` and whose message contains neither value.
    - `loadConfig({ MONGODB_URI: 'm', NPS_API_KEY: 'k' })` returns `port: 3000`, `isProduction: false` and `osrmUrl` equal to the current `DEFAULT_OSRM_URL`.
  - In `parks.integration.ts`, build the router with `createParksRouter(new ParksController(new ParksService(stubAxios, 'test-key', stubParkModel, () => 0)))`. `stubAxios.get` rejects any URL not in the fixture, so a real NPS call fails the test.
- [ ] **Step 2:** Run `cd server && npm test -- loadConfig parks.integration`. Expected: FAIL (`loadConfig` missing; parks test fails because constructors default).
- [ ] **Step 3:** Implement:
  - `loadConfig`, a pure function.
  - Remove every constructor default, and every module-level `getEnv()` and `process.env` read and throw: `parksService.ts:7-19`, `routingService.ts:7`, `geocodingService.ts:7`, `dbConfig.ts:4`.
  - Routers export only factories.
  - `createApp(deps)` mounts `deps.routers`.
  - `index.ts` calls `dotenv.config()` and `loadConfig(process.env)`, prints `ConfigError.message` and exits 1 on error, then `connectDB(config.mongodbUri)`. It builds services (axios, models, config values, `createThrottle(...)`), then controllers, then routers, then `createApp`.
- [ ] **Step 4:** Rewrite every test that uses `jest.spyOn(X.prototype, …)` or `Object.assign(X.prototype, …)` to pass stubs through constructors and `buildTestApp`. Rewrite `api.infrastructure.integration.ts` to test `buildTestApp({})` instead of a hand-built app.
- [ ] **Step 5:** Run `cd server && env -u NPS_API_KEY npm test` and check `grep -rn "spyOn(.*prototype\|\.prototype, {" server/__tests__`. Expected: all suites pass with no key and no network, and the grep prints nothing. Run `npm run typecheck`. Commit `refactor(server): wire services in index.ts with no defaults`.

### Task 2: CI runs every server test (H3 part 1, gate PR)

**Files:** Modify `.agent-safeguards.toml:11`, `.github/workflows/integration_tests.yml:70-74`, and the Commands section of `AGENTS.md`.

- [ ] **Step 1:** Set `tests = "npm test --prefix client && npm test --prefix server"`.
- [ ] **Step 2:** In `integration_tests.yml`, the server job runs `npm test` (all suites) with no `NPS_API_KEY` env. Keep the client job as is.
- [ ] **Step 3:** In `AGENTS.md` Commands, delete the sentence about `NPS_API_KEY` being read at import and the `api.infrastructure` note. Write "Server tests need no environment variables." The `sync-claude-md` pre-commit hook regenerates `CLAUDE.md`; commit both.
- [ ] **Step 4:** Push. Expected: the `check` job and "Server Integration Tests" both run all 16 server suites green without secrets. Commit `ci: run every server test without secrets`.

### Task 3: Express 5 and one error path (M2, #88, L3)

**Files:**
- Create: `server/src/utils/httpErrors.ts`, `server/src/middleware/errorHandler.ts`, `server/__tests__/errorHandler.test.ts`.
- Modify:
  - `server/package.json` (`express@^5.3.0`, `@types/express@^5`);
  - `server/src/app.ts`;
  - `server/src/controllers/*.ts`;
  - `server/src/routes/*.ts`, deleting every `res.locals.error` responder;
  - `server/src/utils/errorResponses.ts`, deleting `sendError` and `serverError`, keeping `serviceUnavailableError`;
  - `server/src/services/*.ts`, which throw the typed errors below.

**Interfaces:**
- Produces:
  ```ts
  export class ValidationError extends Error { constructor(message: string, public readonly details: string | null = null) }
  export class NotFoundError extends Error { constructor(resource: string) }            // message `${resource} not found`
  export class ForbiddenError extends Error { constructor(message = 'Not allowed') }
  export class UpstreamUnavailableError extends Error { constructor(service: string) }  // moves here from vehicleService.ts; GeocodingUnavailableError and RoutingUnavailableError extend it
  export const serviceUnavailableError: (details: string | null) => ApiError            // status 503 (issue #88)
  export const errorHandler: ErrorRequestHandler
  ```
- `errorHandler` maps the errors to status codes:
  - `ValidationError` and `body-parser` `SyntaxError`: 400.
  - `PayloadTooLargeError` (`type === 'entity.too.large'`): 413.
  - `ForbiddenError`: 403.
  - `NotFoundError`: 404.
  - `UpstreamUnavailableError`: 503.
  - Anything else: 500, with `message: 'Something went wrong'` and `details: null`.

- [ ] **Step 1: Write failing tests** (supertest on `buildTestApp`):
  - `POST /api/trips` with body `{"parkSelections":` returns `400` with `content-type` matching `/application\/json/` and `body.success === false`.
  - A stub service throwing `new Error('Cast to embedded failed at path route.days')` returns `500` with `details: null`, and the body does not contain `Cast to`.
  - A stub geocoding service throwing `GeocodingUnavailableError` returns `503`.
  - `trips.integration.ts`: `PUT` of an unknown trip still returns 404 with the same envelope.
- [ ] **Step 2:** Run `cd server && npm test -- errorHandler trips.integration`. Expected: FAIL (the HTML 400 page; the 500 leaks `details`).
- [ ] **Step 3:** Upgrade Express. Make handlers `async`, so they throw and Express 5 forwards rejections. Mount `errorHandler` last in `createApp`, after the static and SPA fallback. Change the SPA fallback route `'*'` to `'/{*splat}'`.
- [ ] **Step 4:** Run `cd server && npm test && npm run typecheck`, then `grep -rn "res.locals.error\|sendError" server/src`. Expected: pass, and the grep prints nothing.
- [ ] **Step 5:** Commit `refactor(server): one error middleware on express 5`. The PR closes #88.

### Task 4: One validator, with caps (M4, L1, H4 cap, M3 part)

**Files:**
- Modify: `server/src/services/requestValidation.ts`, `server/src/services/tripBuilder.ts` (keeps building only), `server/src/controllers/tripsController.ts`, `server/src/controllers/planController.ts`.
- Test: `server/__tests__/requestValidation.test.ts` (extend; G5 created it), `server/__tests__/tripBuilder.test.ts` (the `validateParkSelections` tests move to `requestValidation.test.ts`), `server/__tests__/trips.integration.ts` (the test `POST /api/trips returns the generic 500 when parks are missing from the DB`).

**Interfaces:**
- Produces:
  ```ts
  export const MAX_TRIP_PARKS = 30;   // MAX_PLAN_PARKS = 25 already exists after G5
  export function validateTripBody(input: unknown): Validation<TripBody>   // TripBody = TripExtras & { parkSelections: ParkSelection[] }, so route?: StoredRoute and vehicle?: VehicleSettings; it replaces validateTripExtras
  ```
  `validatePlanRequest` keeps its name and uses `MAX_PLAN_PARKS`. `validateParkSelections` and `isNonEmptyString` move out of `tripBuilder.ts`.

- [ ] **Step 1: Write failing tests.**
  - `visitDate: '2027-02-30'` returns `ok: false`.
  - 31 selections returns `ok: false`.
  - A route `days[0].parkIds: ['ZZZ']` not in the selections returns `ok: false`.
  - `route.days: 'x'` returns `ok: false`.
  - A valid body returns `ok: true`.
  - Integration: the missing-park test in `trips.integration.ts` now expects `400`, with `message` containing `Unknown park` for a park missing from Mongo. (The 26-`parkIds` plan test already exists in `plan.integration.ts`.)
- [ ] **Step 2:** Run `cd server && npm test -- requestValidation trips.integration plan.integration`. Expected: FAIL.
- [ ] **Step 3:** Implement `validateTripBody` with `isCalendarDate`. Map `MissingParksError` to `ValidationError('Unknown park IDs', ids.join(','))`. Route validation covers only the fields the Google migration left on trips; there is no geometry check.
- [ ] **Step 4:** Run `cd server && npm test`. Expected: PASS. Commit `fix(server): validate trip bodies and cap park counts`.

### Task 5: Upstream timeouts, concurrency, queue caps and CORS (H4, M7, L4, L5, H2 part)

**Files:**
- Modify:
  - `server/src/services/forecastService.ts`, `server/src/services/tripBuilder.ts`;
  - `server/src/services/parksService.ts` (alerts call);
  - `server/src/utils/throttle.ts`, only if a throttle survived the Google migration;
  - `server/src/app.ts`, `server/src/index.ts`, `server/package.json` (`p-limit`).
- Tests: `forecastService.test.ts`, `tripBuilder.test.ts`, `app.integration.ts`.

**Interfaces:**
- Produces:
  - `UPSTREAM_TIMEOUT_MS = 8000`, exported from `server/src/services/upstream.ts` and imported by each service file that calls out.
  - `NWS_USER_AGENT = '(Trailblzrs, https://github.com/kinskiwu/Trailblzrs)'`.
  - `ForecastService(apiClient, parkModel, pointsCache: LRUCache<string, NwsPoints>)`, where the cache is built in `index.ts` with `max: 500` and `ttl: 86_400_000`.
  - `buildTripDetails(selections, deps & { forecastConcurrency: number })`.
  - `AppDeps` gains `corsOrigin?: string`.

- [ ] **Step 1: Write failing tests.**
  - The stub `apiClient.get` is called with `expect.objectContaining({ timeout: 8000 })` for every NWS and NPS call.
  - Building 10 selections against a stub that resolves after one tick never has more than 4 forecast calls in flight (count the max of a counter).
  - Two forecasts for the same park call NWS `points` once.
  - NPS calls send `headers['X-Api-Key']` and no `api_key` param.
  - `buildTestApp({}, { corsOrigin: 'http://localhost:5173' })`:
    - with `Origin: https://evil.example` gets no `access-control-allow-origin` header;
    - with the allowed origin gets it.
  - If a throttle remains, its 51st queued call rejects at once with `UpstreamUnavailableError`.
- [ ] **Step 2:** Run the three suites. Expected: FAIL.
- [ ] **Step 3:** Implement. Use `p-limit` for concurrency and the existing `lru-cache` for points. `index.ts` passes `corsOrigin: config.isProduction ? undefined : config.clientOrigin`. With no `corsOrigin`, no CORS middleware is mounted.
- [ ] **Step 4:** Run `cd server && npm test`. Expected: PASS. Commit `fix(server): bound upstream calls and lock cors`.

### Task 6: Park catalog in Mongo, search and pins (M3, M7)

**Files:**
- Create: `server/src/services/parksCatalog.ts`, `server/__tests__/parksCatalog.test.ts`.
- Modify: `server/src/services/parksService.ts`, `server/src/controllers/parksController.ts`, `server/src/routes/parksRouter.ts`, `server/src/models/parkSchema.ts` (add `lat` and `lon` if not stored, and `states: string[]` from NPS `states`), `server/src/index.ts`, `server/src/types.ts`, `server/__tests__/parks.integration.ts`.

**Interfaces:**
- Produces:
  ```ts
  export class ParksCatalog { constructor(apiClient: Pick<typeof axios,'get'>, apiKey: string, parkModel: Pick<typeof Park,'bulkWrite'|'findOne'|'countDocuments'>, now: () => number); sync(): Promise<number>; syncIfStale(): Promise<void> }
  export interface ParksQuery { page: number; limit: number; state?: string; q?: string }
  export interface ParkPin { parkId: string; name: string; lat: number; lon: number }
  ParksService.getParks(query: ParksQuery): Promise<{ parks: Park[]; total: number }>   // Mongo only
  ParksService.getPins(query: Omit<ParksQuery,'page'|'limit'>): Promise<ParkPin[]>
  // GET /api/parks?page&limit&state&q (limit clamped 1–24), GET /api/parks?ids=, GET /api/parks/pins?state&q
  ```

- [ ] **Step 1: Write failing tests.**
  - `sync()` calls NPS once with `limit: 1000` and the `X-Api-Key` header, then calls `bulkWrite` once with one upsert per park.
  - `syncIfStale()` syncs when the collection is empty, when the newest `updatedAt` is over 24 hours old, or when any row lacks `states` or coordinates. It makes no NPS call for a fresh, complete catalog. Owner, asked whether Task 6 should use the "empty or out of date" check or load the full list on every start: "Empty or out of date".
  - Integration:
    - `GET /api/parks?limit=500` passes `limit: 24` to the model.
    - `GET /api/parks?q=yose` returns Yosemite from a stub model seeded with fixture parks.
    - `GET /api/parks?q=St.%20Mary's%20(` returns 200 with an array (Review Focus 3).
    - `GET /api/parks/pins?state=UT` returns every UT fixture park with `lat` and `lon` as numbers.
    - A Yellowstone fixture with NPS `states: 'WY,MT,ID'` is returned for `state=MT` (the park schema stores `states: string[]`).
    - When the catalog is empty and the stub NPS rejects, `GET /api/parks` returns 503 with the JSON envelope (Review Focus 4).
- [ ] **Step 2:** Run `cd server && npm test -- parksCatalog parks.integration`. Expected: FAIL.
- [ ] **Step 3:** Implement:
  - Search with a case-insensitive `$regex` on `name`, built from escaped input (`RegExp.escape` if `node --version` supports it, else `escape-string-regexp`).
  - `index.ts` runs `catalog.syncIfStale()` after connecting and logs a failure without exiting. It also runs `setInterval(() => catalog.sync().catch(log), 86_400_000).unref()`.
  - `getParks` throws `UpstreamUnavailableError('NPS')` when the collection is empty.
- [ ] **Step 4:** Run `cd server && npm test`. Expected: PASS. Commit `feat(server): serve parks from a synced catalog`.

### Task 7: Better Auth, user commands, `requireSession` and rate limits

**Files:**
- Create:
  - `server/src/auth.ts`;
  - `server/src/middleware/requireSession.ts`, `server/src/middleware/rateLimits.ts`;
  - `server/scripts/addUser.ts`, `server/scripts/resetPassword.ts`, `server/scripts/seedDevUser.ts`;
  - `server/__tests__/auth.integration.ts`, `server/__tests__/requireSession.test.ts`.
- Modify:
  - `server/src/config/loadConfig.ts` and `server/__tests__/loadConfig.test.ts`, adding required `BETTER_AUTH_SECRET` and `BETTER_AUTH_URL` (the missing-list test grows to four names), and optional `DEV_USER_PASSWORD`;
  - `server/src/app.ts`, `server/src/index.ts`;
  - `server/package.json`: deps `better-auth`, `@better-auth/mongo-adapter`, `express-rate-limit`, `@inquirer/password`; dev dep `mongodb-memory-server`; scripts `users:add`, `users:reset-password`, `seed:dev` run with `tsx`;
  - `server/env.example`;
  - `server/__tests__/support/buildTestApp.ts`, which gains a signed-in stub auth.

**Interfaces:**
- Produces:
  ```ts
  export const createAuth: (o: { db: Db; secret: string; baseUrl: string; trustedOrigins: string[] }) => ReturnType<typeof betterAuth>  // index.ts passes [config.clientOrigin] in development, [] in production
  export type Auth = ReturnType<typeof createAuth>
  export interface SessionUser { userId: string; name: string }
  export const requireSession: (auth: { api: Pick<Auth['api'], 'getSession'> }) => RequestHandler   // sets res.locals.user: SessionUser, else 401 envelope
  export const createRateLimits: () => { geocode: RequestHandler; plan: RequestHandler; tripRoute: RequestHandler; tripWrites: RequestHandler }  // keyGenerator: res.locals.user.userId
  export interface AppDeps { auth: Auth | AuthStub; routers: AppRouters; clientDist?: string; corsOrigin?: string }
  // test support: signedInAuth(user: SessionUser): AuthStub ; signedOutAuth(): AuthStub
  ```
- Mount order in `createApp`:
  1. `app.all('/api/auth/*splat', toNodeHandler(auth))`.
  2. `express.json()` with the default limit.
  3. `GET /api/health`, which replaces `/api/test`.
  4. `app.use('/api', requireSession(auth))`.
  5. The rate limiters on their paths.
  6. The routers.
  7. The 404, the SPA fallback and `errorHandler`.

- [ ] **Step 1: Check the three facts the docs did not give.** Record the answers in the PR description.
  1. Whether `auth.api.signUpEmail` creates a user when `disableSignUp: true`.
  2. Whether `mongodbAdapter(mongoose.connection.getClient().db())` works.
  3. The REST paths for get-session and sign-out, and the server-side way to set a user's password. Candidates: the admin plugin's `setUserPassword`, or the password hasher plus an `account` update.

  4. The name of the option that lets the Vite dev origin call the auth endpoints (expected: `trustedOrigins`).

  If (1) is no, the scripts create users through the method found in (3).
- [ ] **Step 2: Write failing tests.**
  - `requireSession.test.ts`:
    - with `signedOutAuth()`, `GET /api/parks` returns `401` with the JSON envelope;
    - with `signedInAuth({ userId: 'u1', name: 'Ana Wu' })` it returns 200;
    - `GET /api/health` returns 200 signed out.
  - Rate limits: the 61st `GET /api/geocode` within a minute for one user returns `429` with a `ratelimit` header, while another user still gets 200.
  - `auth.integration.ts` runs against `MongoMemoryServer` and real `createAuth`:
    - a user created as `addUser.ts` creates it signs in with `POST /api/auth/sign-in/email`;
    - the response sets an `httpOnly` cookie;
    - with that cookie, `GET /api/parks` (stub service) returns 200;
    - `POST /api/auth/sign-up/email` is refused.
  - `seedDevUser` throws when `NODE_ENV === 'production'`.
- [ ] **Step 3:** Run `cd server && npm test -- requireSession auth.integration`. Expected: FAIL.
- [ ] **Step 4:** Implement `createAuth` with:
  - `emailAndPassword: { enabled: true, disableSignUp: true }`;
  - `session: { expiresIn: 2_592_000 }`;
  - `database: mongodbAdapter(db)`.

  Then implement `requireSession`, `createRateLimits` (60, 20, 20 and 30 per 60,000 ms, `standardHeaders: 'draft-8'`, `legacyHeaders: false`) and the three scripts. Scripts read flags from `process.argv`, prompt with `@inquirer/password`, load `dotenv` and `loadConfig`, and connect and disconnect Mongo.
- [ ] **Step 5:** Run `cd server && npm test && npm run typecheck`. Expected: PASS. Run `npm run seed:dev` against a local Mongo, then `curl -i -X POST localhost:3000/api/auth/sign-in/email` with the dev user. Expected: 200 and `Set-Cookie: ...HttpOnly`. Commit `feat(server): add family accounts with better auth`.

### Task 8: Trip ownership and names (H1)

**Files:**
- Create: `server/scripts/assignTripOwner.ts`.
- Modify:
  - `server/src/models/tripSchema.ts`: `ownerId: { type: String, index: true }`, `ownerName: String`, `name: { type: String, trim: true, maxlength: 60 }`, `coverImage: String`;
  - `server/src/services/tripsService.ts`, `server/src/controllers/tripsController.ts`;
  - `server/src/services/requestValidation.ts`, where `TripBody` gains `name?`;
  - `server/src/services/tripRouteService.ts`, `server/src/controllers/tripRouteController.ts`: the controller passes `res.locals.user.userId` to `getTripRoute(tripId, viewerId)`, which calls `getTripById(tripId, viewerId)`. `GET /api/trips/:tripId/route` follows the rule of `GET /api/trips/:tripId`: any signed-in user;
  - `server/src/types.ts`, `server/package.json` (script `trips:assign-owner`).
- Tests: `tripsService.test.ts`, `trips.integration.ts`, `tripRouteService.test.ts`, `tripRoute.integration.ts`.

**Interfaces:**
- Produces:
  ```ts
  TripsService.createTrip(owner: SessionUser, details: TripDetails, extras: TripExtras & { name?: string; coverImage?: string }): Promise<{ tripId: string }>
  TripsService.updateTrip(owner: SessionUser, tripId: string, ...same): Promise<{ tripId: string }>   // NotFoundError, ForbiddenError; never changes ownerId
  TripsService.listTrips(ownerId: string, limit: number): Promise<TripSummary[]>
  TripsService.getTripById(tripId: string, viewerId: string): Promise<TripView>   // TripView = stored trip + isOwner + ownerName
  interface TripSummary { tripId; startDate; endDate; parkCount; updatedAt; name?: string; coverImage?: string }
  ```
  `coverImage` is the `image` of the first park on the trip's earliest day, read from the park catalog at save time.

- [ ] **Step 1: Write failing tests.**
  - With users `u1` and `u2`: `u1` creates a trip, `u2` creates a trip, and `GET /api/trips` as `u1` returns exactly `u1`'s trip.
  - `PUT` of `u1`'s trip as `u2` returns `403`. As `u1` it returns `200`, and `ownerId` is unchanged.
  - `GET /api/trips/:id` as `u2` returns `isOwner: false` and `ownerName: 'Ana Wu'`.
  - A body `ownerId: 'u2'` from `u1` is ignored.
  - Names: `'   '` stores no name, and 61 characters returns 400.
  - Summaries include `coverImage`.
  - `assignTripOwner` sets `ownerId`, `ownerName` and `coverImage` (the catalog image of the first park on the earliest day) only on trips without `ownerId`, and leaves `updatedAt` unchanged.
- [ ] **Step 2:** Run `cd server && npm test -- tripsService trips.integration`. Expected: FAIL.
- [ ] **Step 3:** Implement. The controller reads `res.locals.user`.
- [ ] **Step 4:** Run `cd server && npm test`. Expected: PASS. Commit `feat(server): scope trips to their owner`.

### Task 9: Favourites API

**Files:**
- Create: `server/src/models/favoriteSchema.ts`, `server/src/services/favoritesService.ts`, `server/src/controllers/favoritesController.ts`, `server/src/routes/favoritesRouter.ts`, `server/__tests__/favorites.integration.ts`.
- Modify: `server/src/app.ts` (`AppRouters.favorites`, mounted at `/api/me/favorites`), `server/src/index.ts`, `server/__tests__/support/buildTestApp.ts` (an empty `favorites` router by default), `server/src/middleware/rateLimits.ts`, `server/src/services/requestValidation.ts`, `server/__tests__/rateLimits.test.ts`, `server/__tests__/requestValidation.test.ts`.

**Interfaces:**
- Produces:
  ```ts
  FavoritesService(favoriteModel).list(userId): Promise<string[]> ; .add(userId, parkId): Promise<void> ; .remove(userId, parkId): Promise<void>
  // GET /api/me/favorites -> { data: string[] } ; PUT and DELETE /api/me/favorites/:parkId -> 204
  ```
  The schema is `{ userId, parkId, createdAt }`, with a unique index on `{ userId: 1, parkId: 1 }`.
  `FavoritesController(favoritesService, parksService)` takes `Pick<ParksService, 'getParksByIds'>`. `PUT` for a park missing from the catalog returns 404 and stores nothing. `validateParkId` in `requestValidation.ts` holds the 64-character rule. `PUT` and `DELETE` share a `favoriteWrites` limit of 30 a minute per user, like trip writes.
  Owner decision, 2026-12-07: asked whether to rate-limit favourite writes, reject park IDs not in the catalog and move the 64-character check into `requestValidation.ts`, the owner chose "Limit + catalog check (Recommended)".

- [ ] **Step 1: Write failing tests.**
  - `PUT` twice, then `GET`, returns `['p1']`.
  - `DELETE` twice returns 204 both times.
  - `u2` sees an empty list, and `u2`'s `DELETE` of `p1` leaves `u1`'s list unchanged.
  - A `parkId` over 64 characters returns 400, and exactly 64 returns 204.
  - `PUT` of a park missing from the catalog returns 404 and stores nothing.
  - The 31st `PUT` or `DELETE` in a minute returns 429, and `GET` is not limited.
  - `validateParkId` accepts 1 to 64 characters and rejects empty, blank, longer and non-string input.
- [ ] **Step 2:** Run the suite. Expected: FAIL.
- [ ] **Step 3:** Implement. `add` uses `updateOne(..., { upsert: true })`.
- [ ] **Step 4:** Run `cd server && npm test`. Expected: PASS. Commit `feat(server): add favourites`.

### Task 10: Client sign-in, session gate and sign-out

**Files:**
- Create:
  - `client/src/api/AuthApi.ts`, `client/src/queries/auth.ts`;
  - `client/src/pages/SignIn.tsx` and its `.module.css`;
  - `client/src/components/AuthGate.tsx`;
  - `client/src/components/AccountSheet.tsx` and its `.module.css`;
  - `client/src/lib/cacheNames.ts`, `client/src/lib/clearOfflineCaches.ts`;
  - `client/__tests__/AuthGate.integration.tsx`, `client/__tests__/clearOfflineCaches.test.ts`.
- Modify:
  - `client/src/api/ApiProvider.tsx` (`Apis.auth`), `client/src/main.tsx`, `client/src/App.tsx`;
  - `client/src/components/TripList.tsx` (account button in the header);
  - `client/vite.config.ts`, which imports the cache names;
  - `client/__tests__/support/unusedApis.ts`.

**Interfaces:**
- Produces:
  ```ts
  export interface SessionUser { userId: string; name: string }
  class AuthApi { constructor(http = axios); getSession(): Promise<SessionUser | null>; signIn(email: string, password: string): Promise<SessionUser>; signOut(): Promise<void> }
  useSession(): UseQueryResult<SessionUser | null>   // queryKey ['session'], retry: false, networkMode 'offlineFirst'
  useSignIn(), useSignOut()   // signOut onSuccess: queryClient.clear(), resetDraft(), clearOfflineCaches(); onError: keep everything
  // AuthApi.getSession uses { timeout: 4000 }; a timeout counts as a network error
  // TripDraftValue gains resetDraft(): void
  export const CACHE_NAMES = { trips: 'trips', npsImages: 'nps-images' } as const
  export const clearOfflineCaches: (cacheStorage?: Pick<CacheStorage,'delete'>) => Promise<void>
  ```
- `AuthGate` behaviour:
  - Session pending: a spinner.
  - `null`: `<SignIn />` in place, with the URL unchanged.
  - A network error: the children, with the offline note on every route. The trips pages show the note themselves while the browser is offline.
  - A 5xx: the children, with the note "Server unavailable: showing the last copy loaded on this device", not the sign-in form.
  - A user: the children.

  `TripDraftProvider` wraps `AuthGate`, so the draft survives a sign-in by the same user. `AuthGate` remembers the last signed-in `userId` in memory. When a different user signs in, it calls `resetDraft()` before it shows any data; the sign-in itself has already cleared the query cache and run `clearOfflineCaches()`. When the session first answers after an offline start, the last user is unknown, so it clears the query cache and the offline caches and keeps the draft. `main.tsx`'s `QueryCache` and `MutationCache` `onError`, on a 401, clear the query cache, run `clearOfflineCaches()` and set `['session']` to `null`.

  Owner decisions, 2026-12-08: "All as recommended". A user change, and a 401 on a mutation, clear the offline caches and the query cache. A 5xx on `get-session` shows a "can't reach the server" note, not the sign-in form. An offline start shows the offline note. My trips needs no before screenshot.

  Owner decisions, 2026-12-08, second round: "Both as recommended (Recommended)". Every sign-in, including a cold sign-in after a reload, clears the offline caches and the query cache before the app shows. A `clearOfflineCaches()` that rejects or does not settle within 3 s is dropped without logging, and the app continues. Sign-out and the 401 handler use the same call.

- [ ] **Step 1: Write failing tests** (`ApiProvider` stubs, fresh `QueryClient` with `retry: false`):
  - `getSession` resolving `null` shows a "Sign in" button and the admin copy from Global Constraints, with no sign-up link.
  - `getSession` rejecting with a network error renders the trips page and the offline note.
  - `signIn` success renders the app.
  - On `/trips/abc`, signed out, signing in shows trip `abc` (Review Focus 2).
  - With a draft holding 2 parks, a save that returns 401 shows sign-in. After signing in, the draft still holds 2 parks (Review Focus 1).
  - Sign-out success calls `cacheStorage.delete` with `'trips'` and `'nps-images'` and shows sign-in.
  - Sign-out rejecting shows "Couldn't sign out. Try again when you're online." and deletes nothing.
  - With a draft holding 2 parks and `currentTripId: 'a1'`, sign-out success leaves the draft empty with `currentTripId: null`.
  - After a 401, signing in as a different user (`u2` after `u1`) starts with an empty draft.
  - A 401 on any query leaves the query cache empty (`queryClient.getQueryCache().getAll()` has only the session query).
  - `getSession` taking longer than 4 s renders the app in offline mode, not a spinner.
  - `getSession` rejecting with a 503 shows the server note and no sign-in form.
  - Starting offline on `/` and on `/plan` shows the offline note; on `/trips` the note shows once.
  - Signing in as a different user than the last one deletes the offline caches before the trips page shows.
  - A session that first answers after an offline start clears the query cache and the offline caches.
  - A 401 on a mutation deletes the offline caches and keeps the draft.
  - A cold sign-in, with no known last user, deletes the offline caches and clears the query cache before the trips page shows.
  - `clearOfflineCaches` rejecting does not stop sign-in. One that never settles lets sign-in continue after the timeout, with fake timers.
- [ ] **Step 2:** Run `cd client && npm test -- AuthGate clearOfflineCaches`. Expected: FAIL.
- [ ] **Step 3:** Implement. `AuthApi` calls the paths verified in Task 7, with `withCredentials` left at its same-origin default. The account button is a 44 px circle showing the first initial.
- [ ] **Step 4:** Run `cd client && npm test && npm run typecheck`. Expected: PASS. Take screenshots of sign-in and the account sheet. Commit `feat(client): sign in and out`.

### Task 11: Favourites heart, Saved chip and greeting

**Files:**
- Create: `client/src/api/FavoritesApi.ts`, `client/src/queries/favorites.ts`, `client/src/components/HeartButton.tsx` and its `.module.css`, `client/src/lib/firstName.ts`, `client/__tests__/favorites.integration.tsx`, `client/__tests__/firstName.test.ts`.
- Modify: `client/src/api/ApiProvider.tsx`, `client/src/pages/Parks.tsx:103`, `client/src/components/PhotoCard.tsx`, `client/src/components/ParkDetail.tsx`, `client/src/components/ParksList.tsx`, `client/src/queries/parks.ts` (`useParksFilters` gains `saved: boolean` from `?saved=1`).

**Interfaces:**
- Produces:
  ```ts
  class FavoritesApi { constructor(http = axios); list(): Promise<string[]>; add(parkId: string): Promise<void>; remove(parkId: string): Promise<void> }
  useFavorites(): UseQueryResult<string[]> ; useToggleFavorite(): UseMutationResult<void, Error, { parkId: string; saved: boolean }>  // optimistic, rolls back on error
  HeartButton(props: { parkId: string; parkName: string }): JSX.Element
  export const firstName: (name: string) => string   // first whitespace-separated word; '' when blank
  ```

- [ ] **Step 1: Write failing tests.**
  - `firstName`:
    - `firstName('Ana Wu') === 'Ana'`;
    - `firstName('  ') === ''`.
  - The greeting reads "Where to, Ana?". With a blank name it reads "Where to?".
  - The heart has `aria-label` "Save Arches" and `aria-pressed="false"`. A click sets `aria-pressed="true"` before the request resolves.
  - When `add` rejects, it returns to `"false"` and a `role="status"` message announces the failure (Review Focus 5).
  - A 429 from `add` announces "Too many saves. Wait a minute and try again.". A 404 announces "That park is no longer available.". Any other error announces "Couldn't save this park. Try again.". Each returns the heart to `"false"` and none crashes the page.
  - The "Saved" chip shows only favourited parks, fetched through `useParksByIds`.
  - A park photo's `alt` is the park's `imageAlt` (M6 narrow fix: the client `Park` type gains `parkCode` and `imageAlt`).
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `cd client && npm test`. Expected: PASS. Take screenshots of Explore with hearts and the Saved chip. Commit `feat(client): add favourites and a personal greeting`.

### Task 12: Trip names, My trips count and offline cover photos (M8)

**Files:**
- Modify:
  - `client/src/contexts/TripDraftContext.tsx` (`name: string`), `client/src/api/TripsApi.ts` (`TripBody.name?`), `client/src/types.ts` (`TripSummary.name?`, `coverImage?`, `Trip.isOwner`, `ownerName`);
  - `client/src/pages/Plan.tsx` ("Trip name" input, `maxLength={60}`);
  - `client/src/components/TripCard.tsx`, which drops `useParksByIds` and uses `coverImage`;
  - `client/src/components/TripList.tsx` (the count follows the selected tab), `client/src/lib/tripLabel.ts`;
  - `client/src/pages/Itinerary.tsx` (title; Edit only when `isOwner`).
- Tests: `client/__tests__/Trips.integration.tsx`, `client/__tests__/Plan.integration.tsx`, `client/__tests__/tripLabel.test.ts`.

**Interfaces:**
- Produces: `tripTitle(trip: { name?: string; startDate: string; endDate: string }): string`, which returns the name, else the existing date-range label.

- [ ] **Step 1: Write failing tests.**
  - `tripTitle({ name: 'Utah loop', … }) === 'Utah loop'`; with no name, it equals the date-range label.
  - A card with `coverImage` renders that `src` with no parks request made: the stub `parks.getParksByIds` is never called.
  - With 2 upcoming and 1 past trip, the header reads "2 trips" on Upcoming and "1 trip" on Past.
  - Saving from Plan with "Utah loop" sends `name: 'Utah loop'`.
  - An itinerary with `isOwner: false` has no Edit button.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `cd client && npm test`. Expected: PASS. Take screenshots of My trips and the itinerary title. Commit `feat(client): name trips and show cover photos offline`.

### Task 13: Catalog-wide search and all parks on the map (L2)

**Files:**
- Modify:
  - `client/src/api/ParksApi.ts` (`ParksPageQuery.q?`, `getPins`), `client/src/queries/parks.ts` (`useParkPins`; `useParksPage` sends `q`; `useParksFilters` debounces the search with `useDebounce` from `use-debounce`, which `client/src/queries/plan.ts` already uses; `filterParks` is deleted);
  - `client/src/components/ParksSearch.tsx:25-26`, `client/src/components/ParksMapView.tsx` (pins, no pager);
  - `client/src/components/ParksMap.tsx`, which the Google migration (PR #170) draws with `MapCanvas` and `MapMarker` (`AdvancedMarker`); it draws the clusters too.
- Tests: `client/__tests__/Parks.integration.tsx`, `client/__tests__/ParksMap.integration.tsx`.

**Interfaces:**
- Consumes: `GET /api/parks?q=` and `GET /api/parks/pins` (Task 6).
- Produces:
  ```ts
  ParksApi.getPins(q: { state?: string; q?: string }): Promise<ParkPin[]>
  useParkPins(q: { state?: string; q?: string }): UseQueryResult<ParkPin[]>
  ```

- [ ] **Step 1: Write failing tests.**
  - The search input has placeholder "Search national parks".
  - Typing "yose" calls `getParks` once with `q: 'yose'` after 250 ms (fake timers), not once per key.
  - The map renders one marker per pin from `getPins` (3 fixture pins give 3 markers), with no "Page" control.
  - Two pins 1 km apart render one cluster labelled "2" at zoom 3, and two markers after the cluster is clicked.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `cd client && npm test`. Expected: PASS. Take screenshots of the map at 390 and 1280. Commit `feat(client): search the whole catalog and map every park`.

### Task 14: Gas price, itinerary dock, trip tray and tab labels

**Files:**
- Modify:
  - `client/src/pages/Plan.tsx:280-303`;
  - `client/src/pages/Itinerary.tsx`, `client/src/pages/Itinerary.module.css:79,162-190`;
  - `client/src/components/ExportMenu.tsx`, which gains GPX and calendar as Share sheet items;
  - `client/src/components/TripTray.tsx`, `client/src/components/TabBar.module.css:29-35`.
- Tests: `client/__tests__/Plan.integration.tsx`, `client/__tests__/ExportMenu.test.tsx`, `client/__tests__/TabBar.test.tsx`, `client/__tests__/Parks.integration.tsx`, `client/__tests__/Trips.integration.tsx` (the itinerary's tests).

**Interfaces:**
- Produces: `formatGasPrice(value: number): string` in `client/src/lib/fuel.ts`, returning `value.toFixed(2)`.

- [ ] **Step 1: Write failing tests.**
  - The gas input shows `3.10` for `3.1` when not focused, and its label stays "Gas price" (decision `2026-12-06-sketch-gaps.md`).
  - The itinerary dock has exactly two buttons, "Edit" and "Share trip". "Download GPX" and "Add to calendar" appear inside the Share sheet.
  - With 0 picks no tray renders; after one pick it shows "1 park picked".
  - Tab labels are rendered as visible text: not positioned absolutely, checked by the class not being the visually-hidden one.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement. The itinerary sheet's `padding-bottom` becomes `calc(var(--dock-height) + env(safe-area-inset-bottom) + var(--space-6))`, with `--dock-height: 64px` set on `.screen`. The dock also clears the Google map at scroll-top.
- [ ] **Step 4:** Run `cd client && npm test`. Expected: PASS. Take screenshots of Plan, the itinerary scrolled to the last day, Explore with no picks, and the tab bar. Commit `fix(client): format gas price and clear the itinerary dock`.

### Task 15: Live forecast on the itinerary (M5)

**Files:**
- Create: `client/src/api/ForecastApi.ts`, `client/src/queries/forecast.ts`, `client/__tests__/forecast.integration.tsx`.
- Modify: `client/src/api/ApiProvider.tsx`, `client/src/main.tsx`, `client/src/components/ItineraryTimeline.tsx` (including the copy change at line 35).

**Interfaces:**
- Consumes: `GET /api/forecast?parkId=&visitDate=`, which returns `{ data: Forecast }`.
- Produces:
  ```ts
  class ForecastApi { constructor(http = axios); getForecast(parkId: string, visitDate: string): Promise<Forecast> }
  useForecast(parkId: string, visitDate: string, today: string): UseQueryResult<Forecast>  // enabled only when today <= visitDate <= today + 7; staleTime 3_600_000
  ```

- [ ] **Step 1: Write failing tests.**
  - A stop dated today + 2 with stored high `60` and live high `72` shows `72°`.
  - A stop dated today + 10 makes no forecast request and shows the stored value.
  - A live request that rejects shows the stored value.
  - A stop with a null forecast shows "No forecast yet. NWS forecasts cover about the next 7 days."
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement. Pass `today` from one `new Date()` read in `Itinerary.tsx`, so the tests can fix it.
- [ ] **Step 4:** Run `cd client && npm test`. Expected: PASS. Take screenshots of the itinerary. Commit `feat(client): refresh forecasts on the itinerary`.

### Task 16: Wrong text, API doc and README

**Files:**
- Modify the items in `docs/audits/2026-12-06-wrong-text-sweep.md` that earlier tasks did not already fix. They are listed in spec section 6:
  - `server/src/utils/errorResponses.ts:28` ("Eror");
  - `package.json:4`;
  - JSDoc with brace types in `server/src/**/*.ts`;
  - restating comments in `server/src/app.ts`, `server/src/index.ts`, `server/src/services/parksService.ts`, `server/src/controllers/parksController.ts`, `server/src/routes/*.ts`, `server/__tests__/setup.ts`;
  - the message wrap in `server/src/services/forecastService.ts:54`.
- Rewrite: `docs/Trailblzrs-Api-Design.md`, `README.md` (accounts, the four commands, the env table), `server/env.example`.

- [ ] **Step 1:** Run `grep -rn "Eror\|API_KEY is not defined\|contact@myapp.com\|national-parks-app\|7-day\|@returns {\|@param {" server/src package.json`. Expected now: matches. After the fix: none.
- [ ] **Step 2:** Rewrite the API doc from the routers.
  - List every route with method, auth requirement, body and status codes.
  - Endpoints: auth, health, parks with `q`, `ids` and `pins`, alerts, forecast, trips with `isOwner`, favourites, and plan and geocode (as the Google migration left them).
  - Data shapes: `Forecast`, `TripSummary` and the trip model as in `server/src/types.ts`.
  - Upstreams: NPS, NWS, fueleconomy.gov and Google.
- [ ] **Step 3:** Update `README.md`.
  - Replace "No accounts" with the accounts model.
  - Add `users:add`, `users:reset-password`, `seed:dev` and `trips:assign-owner` with one line each.
  - Add `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` and `DEV_USER_PASSWORD` to the env table and to `server/env.example`.
- [ ] **Step 4:** Run lint and both test suites. Expected: PASS. Commit `docs: fix wrong text and document accounts`.

TL;DR: 17 tasks. Run 0–3 first (rules, composition root, CI, Express 5), then the Google migration, then server hardening (4–6), accounts and ownership (7–9), and client work (10–15). Text fixes come last.
