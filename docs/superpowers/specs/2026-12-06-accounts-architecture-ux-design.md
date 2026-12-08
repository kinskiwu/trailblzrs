# Accounts, architecture cleanup and UX polish: design

## Intent

Trailblzrs is a free road-trip planner for one family of about five people. The finish plan is merged, and an architecture audit of `origin/main` at `1ab4f1d` found four High issues before the app can go public:

- **H1:** any visitor can list every trip and overwrite it.
- **H2:** the server is an open, unthrottled proxy for Geoapify and OSRM.
- **H3:** CI skips seven server unit suites, and one test calls the live NPS API.
- **H4:** forecast calls have no timeout.

This phase adds family accounts so each person has their own trips. It cleans up the server with the simplest dependency injection that works, and polishes the UX. The polish includes sketch items that were dropped only because there were no accounts.

The audit is `docs/audits/2026-12-06-architecture-audit.md`. Its finding IDs (H1–H4, M1–M8, L1–L8) are used below.

## Goals

1. **Family accounts.** Email and password sign-in for a handful of people the owner adds. A dev login that needs no outside service.
2. **Per-user trips.** My trips lists only your trips, and only you can edit them. Any signed-in family member can read a trip from its link.
3. **One composition root.** `server/src/index.ts` reads config once and builds every service, controller and router by hand. No module reads `process.env` or throws at import, and every server test runs without an API key.
4. **One error path, validated input and bounded upstream calls.** Express 5 with one error middleware. Every request body is validated, every upstream call has a timeout, and per-user rate limits apply.
5. **CI runs every server test**, with no secrets and no live API calls.
6. **Two owner-delegated calls,** each stated with its reason: the browser-storage rule wording, and forecast freshness.
7. **UX polish** from a review of the current screens: favourites, trip names, a personal greeting, catalog-wide search, all parks on the map, readable pins, offline trip photos, a correct gas price, and an itinerary whose actions do not cover it.
8. **Fix wrong text:** typos, stale docs, JSDoc that disagrees with TypeScript, and comments that restate code.

## Non-goals

- Public sign-up, social sign-in, magic links, password-reset email, or email verification. Each needs either an outside account or an email sender, and five people do not need them.
- Sharing edit rights on a trip, or a family-wide trip list.
- The map provider and how the map draws. The Google Maps section of `docs/superpowers/specs/2026-12-06-finish-trailblzrs-design.md` owns that (see "Coordination").
- npm workspaces and a shared types package (audit M6, T7). The one drift that shows (NPS alt text) is fixed directly.
- Splitting `Plan.tsx` (L6), detecting offline from failed requests (L7), and the audit's Unproven items.
- Choosing a host.

## Anti-goals

- A family member locked out of a saved trip at a trailhead because a session check failed offline.
- One person's trips showing up for someone else on a shared phone after sign-out.
- A password, a session token or the server's API keys in the browser's script-readable storage, in a URL, or in a log.
- Wiring that hides which real object a class gets.

## Constraints

- Repo rules in `AGENTS.md` still bind: API keys stay in the server's environment file, constructor injection, TanStack Query hooks over API classes, CSS Modules with tokens, test first, no `--admin`.
- The "Use no Google APIs" rule is owned by the Google Maps spec. Nothing in this spec uses a Google API.
- Stack: React 19 + Vite 6 + TanStack Query on the client. Express (moving from 4 to 5) + Mongoose 8 on the server.
- Better Auth facts below were checked against its docs on 2026-12-06 (sources at the end). Two facts were not in the docs and are checked first in the build (see "Left to the builder").

## Approaches considered

### Auth

1. **Better Auth, family-only (chosen by the owner).** An open-source library that runs inside the Express server. Users and sessions live in our MongoDB, and the session cookie is `httpOnly` and `secure` in production. Sign-up is disabled with `emailAndPassword.disableSignUp: true`, and the owner adds accounts with a command. It is free, needs no third-party account, and keeps both repo rules as they are. The cost is that we own the user collections and the library upgrades.
2. **Firebase Auth.** Free and familiar to the owner. Not chosen: it is a Google product, which conflicts with "Use no Google APIs". Its web SDK also persists auth in browser storage by default, so it needs `NONE` persistence plus server session cookies.
3. **Auth0.** Free up to 25,000 monthly active users and familiar to the owner. Not chosen: a tenant and callback setup for five people. Its SPA SDK keeps tokens in memory by default, so a reload has to sign in again through Auth0.
4. **Clerk.** Free up to 50,000 monthly retained users. Not chosen: users live outside our database, and a development instance carries state in a URL parameter.

Ruled out: Auth.js for Express (marked experimental), Lucia (deprecated March 2025), passport-github2 (weak upkeep signals).

### Who can open a trip

1. **Private list, readable link (chosen by the owner).** `GET /api/trips` lists only your trips, and only the owner can `PUT`. `GET /api/trips/:id` works for any signed-in user, so the share link keeps working inside the family.
2. Fully private. The share link breaks for everyone but the owner.
3. Family-wide list. Drops the per-user list the owner asked for.

### Server dependency injection

1. **Manual wiring in `index.ts`, no constructor defaults (chosen by the owner).** This is the plain-Express convention: one composition root, sometimes called "Pure DI". About 30 lines of `new X(...)`, no dependency, and a missing dependency is a compile error. Tests call the same constructors with stubs.
2. Manual wiring, keeping defaults for libraries and models (`apiClient = axios`, `parkModel = Park`). Not chosen: each class then has two ways to be built. A test that forgets a stub silently reaches a real API, which is the H3 bug class.
3. A container library. awilix was the best fit, since it needs no decorators. Not chosen: at about 15 singletons it needs about 20 registration lines plus a `Cradle` type, and every constructor changes shape. Missing registrations fail at runtime, and the two throttles would collide by name. tsyringe and InversifyJS need decorator metadata, which esbuild and Vite do not emit.

### Forecast freshness (owner-delegated call)

1. **Refresh live on the itinerary through the existing `GET /api/forecast`, with the stored forecast as the offline fallback (chosen).** The endpoint and service exist, and only a client caller is missing. A trip saved ten days out shows real weather once its days enter the NWS window, without a write. The stored values remain for offline and for days outside the window.
2. Refresh on the server when the trip is read. Not chosen: it turns every read into up to three NWS calls per park, and makes a read depend on NWS.
3. Delete the endpoint and accept frozen forecasts. Not chosen: a trip saved early shows no weather on the day it starts (M5).

### Browser-storage rule (owner-delegated call)

1. **Reword the rule: "Trailblzrs client code stores no data in localStorage, sessionStorage or IndexedDB. The service worker's Cache Storage and Workbox's own cache metadata are allowed." (chosen).** The rule covers our code, not third-party libraries, so it stays true whatever the map SDK does internally. The goal of the rule is that trips and settings live in MongoDB, not on one device. Workbox's expiration plugin keeps timestamps in IndexedDB to cap the image and trip caches. Removing it would let those caches grow without limit on phones.
2. Drop Workbox's `maxEntries` and `maxAgeSeconds`. Not chosen: unbounded caches on the device the app is meant to run on.

## Design

### 1. Accounts

**Auth server.**
- `server/src/auth.ts` exports `createAuth({ db, secret, baseUrl, trustedOrigins })`, where `trustedOrigins` is `[CLIENT_ORIGIN]` in development (the Vite dev server) and empty in production. It returns the Better Auth instance with:
  - `emailAndPassword: { enabled: true, disableSignUp: true }`;
  - the Mongo adapter `mongodbAdapter(db)`;
  - `session.expiresIn` set to 30 days, so a phone stays signed in through a trip.
- `index.ts` builds it from the Mongo client that Mongoose already holds.
- `app.ts` mounts `toNodeHandler(auth)` at `/api/auth/*splat` (Express 5 syntax), before `express.json()`, as the Better Auth Express guide requires.
- Better Auth rate-limits its own endpoints in production by default: 100 requests per 10 s, and 3 per 10 s on `/sign-in/email`.

**User schema.** Better Auth owns the `user`, `session`, `account` and `verification` collections. A user has `id`, `name`, `email`, `emailVerified`, `image`, `createdAt` and `updatedAt`. App data does not go in those collections. Favourites get their own collection (section 4).

**Who must be signed in.**
- Every `/api` route requires a session, except `/api/auth/*` and a new `GET /api/health`, which replaces `/api/test`.
- A `requireSession(auth)` middleware calls `auth.api.getSession({ headers: fromNodeHeaders(req.headers) })`. It puts `{ userId, name }` on `res.locals.user`, or answers 401 with the JSON error envelope.
- The public site therefore no longer exposes the place-search, routing, NPS or NWS proxies to strangers, which closes most of H2.

**Commands** (all in `server/scripts/`, run with `npm run <name>` in `server/`):
- `users:add -- --email <e> --name <n>` prompts for the password without echoing it, then calls `auth.api.signUpEmail` on the server. Server-side calls are not blocked by `disableSignUp` (verify; see "Left to the builder"). A password must be 8–128 characters.
- `users:reset-password -- --email <e>` prompts for a new password. This is the only password reset.
- `seed:dev` creates or updates the dev user `dev@trailblzrs.test`, with the password from `DEV_USER_PASSWORD` in the server's environment file. It refuses to run when `NODE_ENV=production`.
- `trips:assign-owner -- --email <e>` sets `ownerId`, `ownerName` and `coverImage` on every trip that has no `ownerId`. Until it runs, those trips open from their link but appear in no list.

**Config.** `loadConfig(env)` (pure, in `server/src/config/`) reads and validates every variable once:
- Required: `MONGODB_URI`, `NPS_API_KEY`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`.
- Optional: `CLIENT_ORIGIN`, `DEV_USER_PASSWORD`, `PORT`, `NODE_ENV`.
- Map and routing keys follow the Google Maps spec: `GEOAPIFY_API_KEY` and `OSRM_URL` today, `GOOGLE_MAPS_SERVER_KEY` after it lands. `loadConfig` reads whichever set is current.

A missing required value stops startup with one message naming every missing variable, never its value. `README.md` and `server/env.example` list them.

**Client.**
- `AuthApi` in `client/src/api/` calls the Better Auth REST endpoints with axios, like the other API classes: `getSession`, `signIn(email, password)` and `signOut`.
- The Better Auth browser client is not used. Its docs do not say whether it writes to browser storage, and three axios calls cover what the app needs.
- `useSession()` in `client/src/queries/auth.ts` reads the session through TanStack Query.

`App` gates the routes:
- No session: the sign-in screen.
- Session: the app.
- Session check fails with a network error: the app in offline mode. Cached trips stay readable, and the offline note shows. Being offline never sends a user to the sign-in screen.
- A 401 from any API call clears the query cache and sets the session to `null`, which shows the sign-in screen.
- The trip draft survives a sign-in by the same user, so a session that expires mid-save loses nothing. When a different user signs in, the draft is reset.
- The session check times out after 4 s and counts as a network error, so a weak signal shows cached trips instead of a long spinner.

**Sign-out** needs the server.
- The session cookie is `httpOnly`, so only the server can end it.
- When `signOut` succeeds, the client clears the TanStack Query cache and resets the trip draft (selections, `visitDate`, `currentTripId`, name). It also deletes the service worker's `trips` and `nps-images` caches, so the next person on a shared phone sees nothing of the last one's.
- When `signOut` fails, for example offline, nothing is cleared. The account sheet says "Couldn't sign out. Try again when you're online."

A phone that starts offline shows the cached trips of whoever last signed in on it. That is the offline promise working as intended, because the phone belongs to that person.

### 2. Per-user trips (H1)

- The trip schema gains `ownerId: string` (the Better Auth user id, indexed) and `name: string` (optional, at most 60 characters, trimmed).
- `POST /api/trips` sets `ownerId` from `res.locals.user`. The body never carries it.
- `GET /api/trips` returns only trips with `ownerId` equal to the caller. Each summary gains `name` and `coverImage`, where `coverImage` is the photo URL of the first park on the trip's earliest day (see section 5). The trip stores `ownerName`, copied from the session at save time.
- `GET /api/trips/:tripId` returns any trip to any signed-in user. The response gains `isOwner: boolean`, and the client shows Edit only when it is true.
- `PUT /api/trips/:tripId` returns 404 when the trip does not exist and 403 when the caller is not its owner. It never changes `ownerId`.

### 3. Server architecture (M1, M2, M3, M4, M7, H2, H3, H4, L1, L3, L4, L5, issue #88)

**Composition root.**
- `index.ts` is the only file that builds real objects:
  1. Call `loadConfig(process.env)`.
  2. Connect Mongo.
  3. Build every service with `axios`, the Mongoose models, config values and throttles passed in.
  4. Build every controller from the services.
  5. Build the routers through their factories.
  6. Call `createApp({ auth, routers, clientDist, clientOrigin })`.
- Service and controller constructors have no default values.
- Routers export only `create<Name>Router(controller)` factories and no default instances.
- No module calls `getEnv()`, reads `process.env` or throws at import. `dotenv` loads once in `index.ts` and once in each script.
- `AGENTS.md` changes from "a service defaults each one to the real model, HTTP client or config value" to "services and controllers take every dependency through the constructor, with no defaults; only `server/src/index.ts` (and `server/scripts/`) build real ones."
- `CLAUDE.md` mirrors `AGENTS.md`. Its Commands line about `NPS_API_KEY` at import is removed.

**Tests use the same seams.**
- Integration tests build the app with `createApp(...)` from stub services or stub models. The 42 `spyOn(X.prototype, …)` patches and the prototype assignment in `parks.integration.ts` go away.
- `api.infrastructure.integration.ts` tests `createApp`, not a copy of it.
- A test helper builds a signed-in request: a stub `auth` whose `api.getSession` returns a fixed user.

**One error path on Express 5.**
- Upgrade `express` to 5 (5.3.0 on 2026-12-06), where a rejected async handler reaches error middleware.
- Services throw typed errors: `ValidationError`, `NotFoundError`, `ForbiddenError` and `UpstreamUnavailableError`.
- One error middleware in `app.ts` maps them to `{ success: false, message, details }` with 400, 404, 403 or 503. Anything else becomes 500 with no internal text in `details` (L3).
- Malformed JSON and bodies over the limit get the same JSON envelope.
- Controllers write only success responses. The `res.locals.error` responders and the local `sendError` and `unavailableError` copies are deleted.
- `serviceUnavailableError` replaces the three inline 503s (issue #88).

**Validation (M4, L1).**
- One `requestValidation.ts` holds every validator, and `tripBuilder.ts` keeps only building.
- Dates use `isCalendarDate`, so `2027-02-30` gets 400.
- Trip `parkSelections` are capped at 30. Plan `parkIds` are capped at 25, the Routes API's waypoint limit, per the Google spec.
- `route` is validated: each `days[].date` is a calendar date, and each `days[].parkIds` is a subset of the selections. The Google migration lands before this step and stops storing route geometry, so there is no geometry check.
- `name` is validated. An unknown park ID gets 400 from trips as from plan (M3).

**Upstream calls (H4, M7, L4, L5).**
- Every upstream call has a timeout: 8 s, configurable in one constant per service.
- Forecast calls for one save run at most 4 at a time. NWS `points` lookups are cached by park for a day.
- NPS gets `X-Api-Key` in a header, never in the query string.
- The NWS User-Agent names Trailblzrs and the repo URL.
- Any `p-throttle` queue still in use is capped at 50 waiting calls. Past that, the service throws `UpstreamUnavailableError` at once (503). The Google Maps spec removes the Geoapify and OSRM throttles.

**Abuse limits (H2).**
- CORS allows only `CLIENT_ORIGIN` in development. In production there is no CORS middleware, because one origin serves both client and API.
- `express-rate-limit` (8.7.5 on 2026-12-06) is keyed by user id, so it lands with `requireSession` in step 7. It uses the built-in memory store. Limits:
  - `/api/geocode`: 60 requests per minute.
  - `/api/plan`: 20 per minute.
  - Trip writes: 30 per minute.

  A request over a limit gets 429 with `standardHeaders: 'draft-8'`.

**Park catalog (M3, M7).**
- `ParksCatalog.sync()` loads the whole NPS park list into Mongo with one `bulkWrite`. It runs at startup when the collection is empty or out of date, then once a day on a timer started in `index.ts`.
- `GET /api/parks` then reads from Mongo only:
  - `q` searches park names, case-insensitive, across the whole catalog;
  - `state`, `page` and `limit` filter and page the results, with `limit` clamped to 1–24. Each park stores the NPS `states` list, and `state` matches any state in it, so a Montana filter still finds Yellowstone;
  - `ids` returns the parks with those IDs.
- New `GET /api/parks/pins?state=&q=` returns `{ parkId, name, lat, lon }` for every matching park, for the map.
- Saving a trip no longer depends on anyone having opened a parks page.

**CI (H3). This lands in a gate-file PR of its own.** `.agent-safeguards.toml` `tests` becomes `npm test --prefix client && npm test --prefix server`. `integration_tests.yml` runs all server suites, with no `NPS_API_KEY` secret. Once the composition root lands, no server test makes a network call.

**Domain-type drift (M6, narrow fix).** The client `Park` type gains `parkCode` and `imageAlt`, and park photos use `imageAlt` as their alt text.

### 4. Favourites

- A `Favorite` collection: `{ userId, parkId, createdAt }`, unique on `userId + parkId`.
- `GET /api/me/favorites` returns the caller's park IDs. `PUT /api/me/favorites/:parkId` and `DELETE /api/me/favorites/:parkId` add and remove one, and both are idempotent.
- `useFavorites()` and `useToggleFavorite()` live in `client/src/queries/favorites.ts`, and toggling updates the list optimistically.

### 5. UX polish

The look stays the approved sketch (`docs/design/ui-sketch.html`) and the tokens in `client/src/styles/tokens.css`. UI work uses the `ui-ux-pro-max` skill, as the finish spec requires. Each item below comes from a review of the current screens (`docs/design/images/readme-screens.jpg`) and the code.

**Brought back by accounts** (dropped in `docs/decisions/2026-12-06-sketch-gaps.md` only for lack of storage or names):
1. **Greeting:** "Where to, <first name>?", using the first word of the user's name (`client/src/pages/Parks.tsx:103`).
2. **Heart:** on the Featured hero card, each park card and the park detail sheet. It is a 44 × 44 px toggle button with `aria-pressed` and the label "Save <park name>". Explore gets a "Saved" chip next to "All" that shows only favourites.
3. **Trip names:** a "Trip name" field on the Road trip screen. My trips cards and the itinerary title show the name, or the date range when there is none.
4. **Account:** sign-in screen and sign-out.
   - **Sign-in screen:** the app name, email, password and a "Sign in" button. Under it: "Accounts are added by your family's admin. Forgot your password? Ask them to reset it." There is no sign-up link.
   - **Sign-out:** My trips' header has an account button (initial in a circle). It opens a sheet with the user's name and "Sign out".

**Fixes for what the current screens get wrong:**
5. **Search only covers "parks on this page."** Search uses the catalog-wide `q` (section 3) and its placeholder becomes "Search national parks", as in the sketch (`client/src/components/ParksSearch.tsx:25-26`). Typing debounces 250 ms.
6. **The map only shows the current page's pins.** The map shows every park matching the state filter and search, from `GET /api/parks/pins`, and its pager goes away. Picked parks stay numbered in visit order.
7. **Pins overlap (L2).** Pins closer than 44 px on screen group into one cluster button showing the count. Tapping it zooms in until the pins separate. This is the behaviour only. Step 10 comes after the Google migration, so clusters are drawn on the Google map, as that spec describes. If the owner does not approve the Google spec, step 10 draws them on MapLibre with a GeoJSON `cluster` source instead.
8. **Offline trip cards lose their photo (M8).** Each trip summary carries `coverImage`, so a card no longer needs a separate parks request. The photo itself is served from the existing `nps-images` cache.
9. **Gas price shows "$3.1".** The field shows two decimals ("3.10") when not focused, and its label stays "Gas price", as the sketch-gaps decision says.
10. **The itinerary's action bar covers the day list.** The dock becomes one row: "Edit" (owner only) and "Share trip". "Download GPX" and "Add to calendar" move into the Share sheet, which `ExportMenu` already provides. The page's bottom padding equals the dock's height plus the safe-area inset plus `--space-6`, so the last day scrolls clear of it.
11. **The trip tray shows with nothing picked** ("0 parks picked" with a disabled "Plan trip"). The tray appears with the first pick.
12. **Tab bar labels are hidden on phones** (`client/src/components/TabBar.module.css:29`). Labels show at every width, in `--text-caption`, under the icon.
13. **My trips' count ignores the tab.** "3 trips" shows above two Upcoming cards. The count reflects the selected tab.

**Forecast refresh (M5).**
- `ForecastApi` and `useForecast(parkId, date)` live in `client/src/queries/forecast.ts`, with `staleTime` set to 1 hour.
- The itinerary calls it for each stop whose date is from today to today + 7.
- It shows the live forecast when it arrives, and the stored forecast before that, offline, or when the call fails. The stored trip is never rewritten by a read.

### 6. Wrong text

The full list is `docs/audits/2026-12-06-wrong-text-sweep.md`. All of it is fixed:
- **Typo:** "Eror" at `server/src/utils/errorResponses.ts:28`.
- **Wrong messages:**
  - `API_KEY is not defined` becomes `NPS_API_KEY is not defined`; `loadConfig` replaces it.
  - The placeholder NWS User-Agent is replaced.
  - The `package.json` description says "7-day".
- **Wrong comments:**
  - "Save parks to MongoDB if they are new" contradicts the upsert.
  - The `tripsRouter` PUT comment says it replaces only park selections.
  - The `parksRouter` comment omits `state` and `ids`.
- **JSDoc:** JSDoc with brace types that disagree with the TypeScript signatures is fixed. Comments that only restate the code are deleted, per the repo's comment rule.
- **`docs/Trailblzrs-Api-Design.md` is rewritten to the current API:**
  - PUT is implemented;
  - one park minimum;
  - `201 { data: { tripId } }`;
  - `route` and `vehicle` body fields;
  - the missing endpoints, including auth, favourites and pins;
  - the real forecast shape;
  - every upstream.
- **`README.md`:** "No accounts" becomes the accounts model and the user commands. `ItineraryTimeline`'s "Forecast available within 7 days of your visit" becomes "No forecast yet. NWS forecasts cover about the next 7 days."
- **Repo rules:** `AGENTS.md` (mirrored in `CLAUDE.md`) gets the reworded storage rule and the DI rule from section 3.

### 7. Order of work

Each step merges before the next one that depends on it. Steps marked "gate PR" contain only gate files.

0. The `AGENTS.md` rule rewording: the DI rule and the storage rule. Gate PR.
1. Composition root and test seams. This also fixes the parks test that hits live NPS (M1, H3 part 2).
2. CI runs every server test (H3 part 1). Gate PR.
3. Express 5 and one error path (M2, #88, L3).
   The Google Maps migration (other spec) lands here, before step 4.
4. One validator, with caps (M4, L1, H4 cap).
5. Upstream timeouts, concurrency, queue caps and CORS (H4, M7, L4, L5, H2 part).
6. Park catalog in Mongo, `q` search and the pins endpoint (M3, M7).
7. Better Auth, user commands, `requireSession` and per-user rate limits (H2 rest).
8. Trip ownership, names, `isOwner`, favourites API and `trips:assign-owner` (H1).
9. Client sign-in, session gate, sign-out cache clearing and account sheet.
10. Client UX items 1–3 and 5–13.
11. Forecast refresh (M5).
12. Wrong-text fixes, API doc and README. Small fixes ride along with whichever step touches the file first.

## Coordination with the Google Maps spec

The Google Maps design is a section of `docs/superpowers/specs/2026-12-06-finish-trailblzrs-design.md` (merged in PR #145). It replaces MapLibre and OpenFreeMap with the Maps JavaScript API, Geoapify with Places and Geocoding, and OSRM with the Routes API. Trips then stop storing route geometry, drive times and place labels. This spec does not edit that file.

**That spec owns:**
- the map provider and rendering: Explore map, trip route map, and cluster drawing with `AdvancedMarker`;
- the place-search, reverse-geocode and routing upstreams and their endpoints, including the new `GET /api/trips/:tripId/route`;
- the `GOOGLE_MAPS_SERVER_KEY` and browser-key variables;
- the trip route fields;
- the `AGENTS.md` rule lines on Google APIs and on keys reaching the client.

**This spec owns:**
- everything in "Design" above, including the map's data (`/api/parks/pins`) and the cluster behaviour;
- the `AGENTS.md` architecture paragraph and the storage rule line.

**Where they meet:**
- Every Google endpoint is built in the composition root and sits behind `requireSession`. `GET /api/trips/:tripId/route` follows the same rule as reading a trip: any signed-in user.
- The rate limits in section 3 apply to `/api/geocode*` and `/api/plan`, whichever provider serves them.
- The plan caps park counts at 25, the Routes API's waypoint limit. That lowers this spec's 30 for `parkIds`; trip `parkSelections` stay at 30.
- The Google services take their client and key through the constructor with no defaults, like every other service.

**Order:** steps 1–3 here (composition root, CI, Express 5) land first, because the Google services plug into them. The Google migration lands next, then steps 4 onward. That way, validation, timeouts and limits are written once, against the services that stay.

## Testing

Test first, through the constructor and provider seams.

- **Server unit:**
  - `loadConfig` rejects missing variables and names them without values;
  - validators cover `2027-02-30`, 31 parks, a route naming an unselected park and an over-long name;
  - the throttle queue cap;
  - forecast concurrency.
- **Server integration (supertest on `createApp`):**
  - 401 without a session on every protected route;
  - `GET /api/trips` returns only the caller's trips;
  - `PUT` by a non-owner gets 403;
  - `GET /api/trips/:id` by another user returns `isOwner: false`;
  - favourites are idempotent;
  - malformed JSON returns `400 application/json`;
  - the 429 after the geocode limit;
  - `?limit=500` is clamped;
  - an unknown park returns 400;
  - pins return every matching park.
- **Auth:** one integration test runs real Better Auth against `mongodb-memory-server`, added as a dev dependency. It runs inside the test process, so CI needs no Mongo service and no extra gate PR. Its one-time `mongod` download is a package fetch, not a call to an app upstream. The test signs in the seeded user and reaches a protected route.
- **Client:**
  - the session gate shows sign-in on 401 and the app offline on a network error;
  - sign-out clears the query cache, the trip draft and both service worker caches, and clears nothing when the sign-out request fails;
  - a different user signing in after a 401 starts with an empty draft;
  - the heart toggles with `aria-pressed`;
  - the greeting uses the first name;
  - search sends `q`;
  - the gas field formats two decimals;
  - the itinerary prefers a live forecast and falls back to the stored one.
- **Screenshots:** every client UI PR attaches before and after screenshots at 390 and 1280 px, per `AGENTS.md`.

## Left to the builder

- **Better Auth checks, first in step 7:**
  - whether `auth.api.signUpEmail` works with `disableSignUp: true`. If not, the commands create users with Better Auth's server-side admin or internal adapter API.
  - That passing `mongoose.connection.getClient().db()` to `mongodbAdapter` works.
  - The exact REST paths for get-session and sign-out.
- Exact file names for new helpers, and the rate-limit numbers within reason.
- Whether favourites live in their own service or in `TripsService`'s neighbour file.
- The cluster threshold beyond "closer than 44 px".

## Sources

- Better Auth:
  - [Express integration](https://www.better-auth.com/docs/integrations/express)
  - [Mongo adapter](https://www.better-auth.com/docs/adapters/mongo)
  - [Cookies](https://www.better-auth.com/docs/concepts/cookies)
  - [Email and password](https://www.better-auth.com/docs/authentication/email-password)
  - [Options (`disableSignUp`)](https://better-auth.com/docs/reference/options)
  - [Rate limit](https://www.better-auth.com/docs/concepts/rate-limit)
- Express 5:
  - [Error handling](https://expressjs.com/en/guide/error-handling.html)
  - [Migration guide](https://expressjs.com/en/guide/migrating-5.html)
- [express-rate-limit](https://github.com/express-rate-limit/express-rate-limit)
- [workbox-expiration](https://developer.chrome.com/docs/workbox/modules/workbox-expiration)
- Dependency injection:
  - [Composition Root](https://blog.ploeh.dk/2011/07/28/CompositionRoot/)
  - [Pure DI](https://blog.ploeh.dk/2014/06/10/pure-di/)
  - [awilix](https://github.com/jeffijoe/awilix/blob/master/README.md)
- Auth pricing and setup:
  - [Firebase auth persistence](https://firebase.google.com/docs/auth/web/auth-state-persistence)
  - [Firebase pricing](https://firebase.google.com/pricing)
  - [Auth0 SPA SDK](https://auth0.com/docs/libraries/auth0-single-page-app-sdk)
  - [Auth0 pricing](https://auth0.com/pricing)
  - [How Clerk works](https://clerk.com/docs/guides/how-clerk-works/overview)
  - [Clerk pricing](https://clerk.com/pricing)

TL;DR: family-only Better Auth accounts with per-user trips and readable share links. A hand-wired composition root with no constructor defaults. Express 5 with one error path, validation, timeouts and rate limits. CI runs every server test. Forecasts refresh live. Thirteen UX items, including favourites, trip names and catalog-wide search.
