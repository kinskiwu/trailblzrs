# Next features: design

## Intent

Trailblzrs is built and installable. This design covers the next five areas a family hits on first use:

1. Richer park filters.
2. A map card that leads somewhere, and a List button that keeps the search.
3. Road-trip stops: gas, food, restrooms and campsite pointers.
4. Editing and deleting trips, including the offline copy.
5. The palette C visual system.

The areas share three foundations: one filter query path, one NPS data path and one role-named token layer. Each new module below names the job that earns its place.

Code references point at `origin/main` `8bcd99f`.

## Goals

1. Find "just the national parks" across several states, by activity, fee, scenery and camping.
2. From the map card, open details, save a park, and add it without losing the tap.
3. Keep search, filters and scroll when switching between list and map.
4. Answer "where do we stop on this drive" and "where can we camp" at no Google cost.
5. Delete and rename a trip with Undo, and drop its offline copy on every device.
6. Refuse a stale edit instead of overwriting a newer one.
7. Give the app a look of its own whose signature element shows real trip data.

## Non-goals

- An AI trip planner. Out of scope because of cost.
- Hotels, lodging or booking. Campsites link out to Recreation.gov.
- Drive time from my location, and per-park drive time on Explore cards. Dropped.
- Campground availability. No official API exists, and polling raises fairness concerns.
- Campgrounds as routed waypoints. That reopens the overnight-stops non-goal.
- A component library, Storybook, a theme provider or a token build step.

## Anti-goals

- A list and a map that show different parks for the same filters.
- A deleted trip that still opens offline with live Edit and Share buttons.
- A filter that reads "No dogs" when the truth is "no data".
- A billed Google call that fires on page load.
- A background job whose absence makes data wrong rather than old.

## Constraints

- All stored data lives in MongoDB Atlas: trips, saved parks, catalog, facilities, usage counters and edit snapshots. Instance memory holds only disposable caches.
- Client code stores no data in localStorage, sessionStorage or IndexedDB. Only the service worker's Cache Storage keeps offline copies of server responses.
- Trips store Google place IDs and no other Google content. Nothing caches Google route, label or tile data.
- Each new billed Google Maps Platform call needs the owner's approval before it is built. The budget is about $5 a month.
- The 7-day visit-date cap stays, because NWS forecasts cover about 7 days. One pure function, `isInVisitWindow` in `client/src/lib/visitDate.ts`, defines it.
- Server services and controllers take every dependency through the constructor, with no defaults. Only `server/src/index.ts` and `server/scripts/` build real ones. Routers are factories that receive their controller.
- Client server data flows through TanStack Query hooks in `client/src/queries/` over API classes in `client/src/api/`.
- NPS allows 1,000 requests an hour per key ([NPS API guides](https://www.nps.gov/subjects/developer/guides.htm)).
- Designs assume the planned deployment, which is unapproved (see "Deployment dependencies"):
  - Cloud Run, scale to zero, at most 3 stateless instances of 512 MiB.
  - CPU only while a request runs, so in-process timers can stall.
  - Caches and rate limits live per instance.
  - Atlas M0: 0.5 GB storage, 100 operations per second. No CDN.

## Current state, relevant parts

**Filters.**
- Explore filters by one state and a name search (`server/src/controllers/parksController.ts:14-28`).
- `ParksService` builds its match in a private `parkFilter` (`server/src/services/parksService.ts:36-39`) for both list and pins.
- The catalog holds 475 NPS units, and 52 carry the designation "National Park".
- `toStoredPark` drops `designation` and `entranceFees`. It stores NPS topics as `historicalRelevance` (`server/src/services/parksCatalog.ts:48`).
- `syncIfStale()` runs at boot, and a daily `setInterval` repeats the sync (`server/src/index.ts:28-30`).

**Map.**
- `/` and `/map` are two routes (`client/src/App.tsx:16-27`) and two tabs (`client/src/components/TabBar.tsx:7-12`). List is a Home-tab link.
- The map branch of `pages/Parks.tsx` returns early at line 123, with no tray, chips or banners.
- `ParksMap` keeps the open park in `useState` (`client/src/components/ParksMap.tsx:104`). The card cannot open `ParkDetail`.
- Only `ActionControls` sets the visit date, inside the Filters sheet (`client/src/components/ActionControls.tsx:47,56-57`). Later adds reuse it without a prompt (`client/src/components/ParksList.tsx:64-67`), so no second day can be added.
- The Plan page keeps a second date, `planForm.startDate` (`client/src/pages/Plan.tsx:157-160`), with its own copy of the 7-day cap (`:50`). `ActionControls.tsx:15` holds the first copy.
- The map ignores `saved=1` (`client/src/components/ParksMapView.tsx:10-14`). With no visit date, map "+" does nothing (`:30-33`).
- PR #110 (`fix/map-failure-states`) is open. It shows "Map unavailable" on `FAILED` and `AUTH_FAILURE` through `useApiLoadingStatus()`.

**Stops.**
- The server calls only NPS `/parks` and `/alerts`.
- `Leg` draws each drive as one line (`client/src/components/ItineraryTimeline.tsx:150-161`).
- `longDrive` reaches the client (`client/src/types.ts:112`) but never renders.

**Trips.**
- `tripsRouter` has no `DELETE` or `PATCH` (`server/src/routes/tripsRouter.ts:7-13`). PUT is last write wins and refetches every forecast.
- The service worker caches trips NetworkFirst (`client/vite.config.ts:63-72`). A 404 never replaces a cached 200, so a deleted trip opens offline.
- Edit overwrites unsaved new-trip picks without warning (`client/src/contexts/TripDraftContext.tsx:123-125`).

**Look.** Hex values live only in `client/src/styles/tokens.css`, enforced by Stylelint. Dark selected chips sit at 1.12:1.

## Approaches considered

**Where filters run.**
1. **One server-side match for list, pins and counts** (chosen). Three endpoints cannot disagree.
2. Filter in the browser, about 54 KB gzipped. It is a second filter implementation beside paging and pins.
3. Per-endpoint filter code, as today. A filter added to one endpoint splits the views.

**Filter counts.** Faceted counts in one `$facet` aggregate (chosen). Each dimension ignores only its own clause. Plain counts would zero a state's siblings once one is picked.

**Explore structure.**
1. **One route with `view` and `park` as search params** (chosen). A toggle changes a param, not the path, so scroll survives.
2. Two routes treated as one tab. It ships first as an interim step.
3. Four tabs as sketched. It keeps "List goes to Home".

**Where the selected park lives.** The URL (chosen): Back closes the card and a link reopens it. `TripDraftProvider` holds the trip being built; which card is open is view state.

**Saved with filters.**
1. **Saved is an exclusive Explore mode** (chosen). Saved parks live behind `/api/favorites`, so list and map read one query and no filter applies.
2. Saved as a filter in the shared match. Three endpoints would carry saved IDs, and each cache key would vary per user.

**Who owns NPS data.**
1. **The catalog sync owns datasets a filter needs across all parks; a read-through service owns per-park data** (chosen). Each collection has one writer.
2. Sync everything daily. It fetches restrooms for 475 units nobody opens.
3. Read through everything. A filter over every park cannot read one park at a time.

**One `StopsSource` interface over NPS, OpenStreetMap and Google.** Rejected. The sources answer different questions under different storage rules:
- NPS answers "what is inside this park", and may be stored.
- OpenStreetMap answers "what is in the gateway town", and may be stored with attribution.
- Google answers "what is along this drive now", and only place IDs may be stored.

One interface would hide the storage rule, which a reviewer most needs to see.

**Stops along the route.** A free Maps URL per leg comes first. Opening a link incurs no charge ([Maps URLs](https://developers.google.com/maps/documentation/urls/get-started)). Places search along the route is billed and duplicates it.

**Deleting a trip.**
1. **Soft delete with a 30-day TTL index and Undo** (chosen). MongoDB purges with no timer.
2. Hard delete behind a confirm dialog. People click through confirmations out of habit ([NN/g](https://www.nngroup.com/articles/confirmation-dialog/)).

**Removing a stale offline copy.** Client eviction on any 404 or 410 read (chosen). A Workbox `fetchDidSucceed` plugin may not survive `generateSW` serialisation (unverified).

**Concurrent edits.**
1. **A `revision` number in the write filter** (chosen). Check and write are one atomic `findOneAndUpdate`. The revision rides in the cached JSON.
2. `ETag` and `If-Match`. Express already sends weak content-hash ETags by default ([Express app settings](https://expressjs.com/en/5x/api/application)). Two meanings on one header would mislead.
3. Mongoose `optimisticConcurrency`. It covers `save()` only ([Mongoose guide](https://mongoosejs.com/docs/guide.html#optimisticConcurrency)).

**Scheduled work.**
1. **One Cloud Run job, started daily by Cloud Scheduler** (chosen, once approved). No public surface, and CPU for the whole run.
2. An HTTP endpoint for Scheduler. It needs its own auth and holds a request open.
3. The in-process timer, as today. It stalls without request CPU and multiplies across instances.

**Visual system.** Role-named tokens in `tokens.css`, guarded by built-in Stylelint rules and a contrast test (chosen). CSS is the only consumer, so a token build step adds a pipeline for nothing.

**Fonts.** Static Fontsource files (chosen). Variable file names miss the precache glob (`client/vite.config.ts:48`).

## Testing strategy

Work test first through the existing seams. Each feature gets at most three tests:

1. **Happy path.** The user goal through the narrowest real seam. Server: supertest against MongoMemoryServer. Client: the shared `stubApis(overrides)` for `ApiProvider`, `newQueryClient()` with `retry: false`, and `MemoryRouter`.
2. **One parametrized edge and failure test.** A table of inputs and results, through a pure function where one exists.
3. **Fail-closed**, only where the contract needs it. It proves missing data or a refused write never looks like success.

Stub NPS, NWS and Google at the HTTP edge; Google fixtures use invented coordinates. No test asserts CSS or snapshots.

## Design, by phase

### System context

```mermaid
%%{init: {'theme':'base','flowchart':{'htmlLabels':false,'wrappingWidth':760}}}%%
flowchart LR
  USER["Family member<br/>installed PWA, phone or laptop"] --> SW["Service worker<br/>precache, trips and facilities NetworkFirst"]
  USER -->|map tiles| GMJS["Maps JavaScript API<br/>browser key, never cached"]
  SW --> RUN["Cloud Run service, at most 3 instances<br/>Express serves client/dist and /api"]
  RUN --> ATLAS[("Atlas M0<br/>parks, campgrounds, parkfacilities, trips")]
  RUN -->|server key| GAPI["Places, Geocoding, Routes<br/>live answers, never stored"]
  RUN --> NPS["NPS API<br/>parks, campgrounds, amenities, alerts"]
  RUN --> NWS["NWS forecasts"]
  SCHED["Cloud Scheduler, daily<br/>needs deployment approval"] --> JOB["catalog-sync Cloud Run job"]
  JOB --> NPS
  JOB --> ATLAS
```

### Cross-cutting architecture

#### One filter query path

**Rule: list, pins and counts take the same parameters and share one pure match builder.**

| Layer | Module | Job |
| --- | --- | --- |
| Vocabulary | new `server/src/services/parkVocabulary.ts` | Constant tables: designation and scenery groups, activities, state names, thresholds |
| Validation | `server/src/validation/parks.ts` | Pure `validateParkFilters(query)`, replacing the controller's private parser |
| Match | new `server/src/services/parkMatch.ts` | Pure `toParkMatch(filters)` and `toFacetPipeline(filters)`, replacing `parkFilter` |
| Service | `ParksService` | `getParks`, `getPins` and new `getFilterOptions` take `ParkFilters` |
| HTTP | `ParksController`, `createParksRouter` | New `GET /api/parks/filters` |
| Client API | `ParksApi` | Three methods take one `ParkFilters` and send lists as comma strings |
| Client URL | new `client/src/lib/parkFilters.ts` | Pure `readParkFilters(params)` and `writeParkFilters(params, changes)`; with `saved=1`, read returns no filters and write drops them |
| Client queries | `client/src/queries/parks.ts` | `useParksPage`, `useParkPins` and new `useParkFilterOptions` key on one normalised `ParkFilters` |

`readParkFilters` sorts, dedupes and drops unknown values. `state=AZ,UT` and `state=UT,AZ` then share one cache entry, and a stale link still loads.

An integration test checks that list `total`, pins length and options `total` agree. A client test covers Saved mode: list and map show the same saved parks, even from a link that also carries filters (see Phase 1 tests). Together the two tests guard the first anti-goal.

#### One NPS data path

**Rule: if any filter needs a dataset across all parks, the catalog sync owns it. If only a park card needs it, the read-through facilities service owns it. Each collection has exactly one writer.**

Campgrounds forced the rule. The camping filter needs every park's campgrounds, and a per-park read-through cannot serve it. So the sync owns campgrounds, and the facilities service reads them.

```mermaid
%%{init: {'theme':'base','flowchart':{'htmlLabels':false,'wrappingWidth':760}}}%%
flowchart LR
  TRIG["Trigger: boot-time syncIfStale today<br/>catalog-sync job once approved"] --> SYNC["syncCatalog<br/>ParksCatalog then CatalogEnrichment"]
  NPSA["NPS /parks, /campgrounds, /thingstodo<br/>paged by fetchNpsPages"] --> SYNC
  SYNC -->|sole writer| PARKS[("parks<br/>filter fields, enrichedAt")]
  SYNC -->|sole writer| CAMPS[("campgrounds<br/>one row per NPS campground")]
  NPSB["NPS /amenities/parksplaces, /visitorcenters<br/>paged by fetchNpsPages"] --> FAC["ParkFacilitiesService<br/>read-through, 7-day freshness"]
  FAC -->|sole writer| PF[("parkfacilities<br/>parkCode, restrooms, visitor centres")]
  CAMPS -->|reads| FAC
  PARKS --> MATCH["toParkMatch<br/>list, pins and counts"]
  FAC --> CARD["GET /api/parks/:parkId/facilities<br/>park card and itinerary"]
```

| Module | Job | Dependencies |
| --- | --- | --- |
| new `server/src/services/npsPages.ts` | Pure `fetchNpsPages(http, apiKey, url, params, onPage)`: walks pages to `total`, with timeouts and key-free errors | `http: Pick<typeof axios, 'get'>` as an argument |
| new `server/src/services/parkEnrichment.ts` | Pure reducers: `designationGroupOf`, `entranceFeeMinOf`, `campingByPark`, `petsByPark`, `winterByPark`, `toCampground` | None |
| `ParksCatalog` (existing) | The `/parks` step; `toStoredPark` gains the new `/parks` fields | Unchanged |
| new `server/src/services/catalogEnrichment.ts` | `CatalogEnrichment.sync()` runs each source alone and writes only sources that succeeded | `http`, `apiKey`, `parkModel: Pick<typeof Park, 'bulkWrite'>`, `campgroundModel: Pick<typeof Campground, 'bulkWrite' \| 'deleteMany'>`, `now`, `logger: Pick<Console, 'info' \| 'warn'>` |
| new `server/src/services/catalogSync.ts` | Pure `syncCatalog({ catalog, enrichment, logger })`: one step order for both triggers | Arguments only |
| new `server/scripts/syncCatalog.ts` | The job's composition root; exits non-zero if `/parks` fails | Builds real ones |

`syncCatalog` exists because two triggers run one sequence. Without it, `index.ts` and the script would each copy the order.

Reducers consume page by page, so the job never holds all 3,577 things-to-do records. The sync makes about 6 to 10 NPS calls a day. The facilities service makes at most 2 per opened park per week.

#### Background-job policy

Pick the lightest trigger that works, in this order:

1. **Inside MongoDB: a TTL index.** It purges deleted trips with no app code running.
2. **Inside the request: read-through refresh.** The facilities service refreshes a stale park within `UPSTREAM_TIMEOUT_MS`. A refresh after the response could stall without request CPU.
3. **At boot: `syncIfStale()`.** A cold start that finds the catalog over a day old syncs it.
4. **At most one scheduled job: `catalog-sync`.** A Cloud Run job runs `server/scripts/syncCatalog.ts` daily. A new catalog-wide source joins it as a step, never as a second job.

Rules at every level:
- Remove the daily `setInterval` (`server/src/index.ts:30`).
- Correctness never depends on a job. Derived records carry `enrichedAt` or `checkedAt`, and reads tolerate age.
- Every trigger states late and never:

| Trigger | Late | Never |
| --- | --- | --- |
| TTL index | Tombstones linger | `lifecycleOf` already treats them as purged; a one-off script clears them |
| Read-through | The user waits up to the upstream timeout | The stored copy shows "Checked <date>" |
| Boot sync or job | Filters use yesterday's data | Filters use older data; `enrichedAt` shows the age |

Boot sync has a known weakness. It runs beside `listen`, and Cloud Run may throttle CPU once the instance idles. Whether a run finishes first is unverified. Each source writes only on full success, so a stalled run writes nothing partial.

#### Explore URL state

| Param | Owner hook | Example | Resets `page` |
| --- | --- | --- | --- |
| `q`, `state`, `type`, `act`, `scene` | `useParksFilters()` | `state=UT,AZ` | yes |
| `free`, `camp`, `pets`, `winter`, `sort` | `useParksFilters()` | `camp=rv` | yes |
| `saved` | `useParksFilters()` | `saved=1` | yes |
| `page` | `useParksFilters()` | `page=3` | n/a |
| `view`, `park` | new `useExploreView()` | `view=map&park=<parkId>` | no |

- **One merge function.** Pure `mergeSearchParams(previous, changes)` sits under both hooks. It is today's local `update` (`client/src/queries/parks.ts:88-99`), moved to `client/src/lib/`. `useParksFilters` moves to `client/src/hooks/useParksFilters.ts`, so `queries/` holds only TanStack Query hooks.
- **Two hooks, two reset rules.** Filters decide which parks show. View and selection decide how they show.
- **History.** Chip taps and card opens push, so Back undoes them in order. Text search replaces. Swapping one open card for another replaces.
- **Pins take the full filter set.** `useParkPins` keys on normalised `ParkFilters`, not `{ state, q }`.
- **Saved is an exclusive mode.** `saved=1` shows exactly the user's saved parks, and no filter applies. List and map both read `useSavedParks()`, so they cannot differ. The saved IDs live in Atlas behind `/api/favorites`, and the client stores nothing.
- **Entering Saved.** The Saved chip pushes `saved=1` and drops `q`, `state`, `type`, `act`, `scene`, `free`, `camp`, `pets`, `winter` and `page`. `sort` and `view` stay.
- **Leaving Saved.** While Saved is on, the list view hides the search box and Filters button, and the chip row reads "Saved · N parks · Clear". "Clear" pushes the unfiltered Explore. On the map the search stays, and typing or setting a filter leaves Saved. A link that sets a filter drops `saved`.
- **Stale links.** `readParkFilters` returns no filters when `saved=1`, so `?saved=1&state=UT` still shows the saved parks.
- **Back.** Entering and leaving Saved both push. Back from Saved returns to the earlier filters, and Back after Clear returns to Saved. The List and Map toggle keeps `saved`.
- **Endpoints stay user-agnostic.** List, pins and filters never receive saved IDs. `useParksByIds` fetches the saved records by ID, as today.
- **Desktop bounds, if approved, join the shared path.** `bounds` becomes one more dimension in `toParkMatch`.
- **Visit date has one home.** It is draft state in `TripDraftProvider`, not a filter and not a URL param. One field, `VisitDateField`, edits it.
  - **Three places show the field.** The date sheet, the tray and the Plan page's "Leave on" row. The Filters sheet drops Visit date.
  - **The date sheet.** "+" with no date opens "When are you going?" with a pending park, which Done adds. List, map card and detail sheet share it.
  - **The tray.** With a date set, it reads "Adding for Sun 14 Jun · Change". With none, it reads "No date yet · Set". Both open the sheet with no pending park.
  - **Picked parks.** Each keeps the date it was added with. A new date changes only later adds. To move a pick, remove it and add it again.
  - **Edit mode.** `startEditing` leaves `visitDate` empty, so the first add asks for a date.
  - **Plan.** "Plan trip" gives each pick a day from the "Leave on" date, as today. That replaces the picks' dates.
  - **Forecasts.** The draft holds none. Save and Plan fetch each pick's forecast for its own date, so a date change fetches nothing.
  - **The cap.** `isInVisitWindow` in `client/src/lib/visitDate.ts` is the only definition. The field, the Plan blocker and `useForecast` (`client/src/queries/forecast.ts:6`) read it.

#### Phase order and dependencies

**PR #110 (`fix/map-failure-states`) lands first.** The map card's failure states build on its `useApiLoadingStatus()` handling.

```mermaid
%%{init: {'theme':'base','flowchart':{'htmlLabels':false,'wrappingWidth':760}}}%%
flowchart TB
  PR110["PR #110<br/>map failure states"] --> CARD["Map card fix<br/>and date sheet"]
  CARD --> TAB["One Explore tab<br/>Saved on the map"]
  CARD --> POLISH["Map polish<br/>sized images"]
  GUARDS["UI guards<br/>contrast fixes"] --> ALIAS["Role-token aliases"]
  EDIT["Edit guard"]
  LINKS["Stop links<br/>long-drive chip"]
  DEL["Soft delete<br/>offline eviction"] --> REV["Rename<br/>revision check"]
  TAB --> FILT["Filter query path<br/>type, states, activities"]
  ALIAS --> FILT
  FILT --> FEES["Fee and scenery<br/>filters"]
  FILT --> ROUTE["One Explore route<br/>view and park in URL"]
  ALIAS --> SWAP["Palette C value swap"]
  FILT --> ENRICH["Catalog enrichment<br/>campgrounds collection"]
  ENRICH --> JOB["catalog-sync job"]
  ENRICH --> FACS["Facilities and campsites"]
  ENRICH --> DOGS["Dog-friendly and<br/>winter filters"]
  FACS --> REST["Restrooms<br/>fuel notes"]
  ROUTE --> SIG["Signature components"]
  SWAP --> SIG
  ROUTE --> SHEET["Phone sheet<br/>cluster list"]
  SIG --> VOICE["Voice, states, mark"]
  DEL --> VOICE
```

The edit guard, stop links and soft delete have no dependencies and start at once. Owner gates:
- Map card fix: decision 3.
- Filter query path: decisions 4 and 5.
- One Explore route: decision 2.
- Value swap: decision 6.
- `catalog-sync` job: decision 1 and deployment approval.

#### UI rollout against feature PRs

`pages/Explore.tsx`, `components/ParksList.*` and `components/ItineraryTimeline.*` carry most collisions.

1. **Guards and contrast fixes land early.** Every later screenshot would show the contrast bugs.
2. **Role-token aliases land before the chip row, filter sheet and preview card.** New components use role names. The aliases are direction-neutral, so they wait on no decision.
3. **The value swap lands after the aliases.** Modules read only role tokens, so feature components stay untouched.
4. **Structural Explore work lands before the signature step.** `PickedTag` then styles a stable list and card.
5. **`ItineraryTimeline` changes queue:** extract a `Stop` component that owns `useParkFacilities`, then day numbers, then stop links.
6. **Voice and states come after trip delete.** The Undo bar and 410 page are then written once.

Every client UI PR captures before and after screenshots at 390 and 1280 px.

#### Deployment dependencies

The deployment design is unapproved. These parts depend on its open items:

| Open item | Dependent parts | If it changes |
| --- | --- | --- |
| Scheduled jobs | `catalog-sync` job; a second `tsc` config so `server/scripts` compiles into the image | Boot sync stays the only trigger |
| CPU only during requests | No after-response refresh; timer removed; boot sync may stall | Always-on CPU makes boot sync reliable |
| At most 3 instances | Per-user write limits act as 3 times `TRIP_WRITES_LIMIT`; hard Google caps live in MongoDB | More instances multiply limits |
| Atlas M0 limits | No new parks indexes; batched sync writes; TTL build on M0 unverified | A paid tier eases batching |
| Express serves static files | `immutable` caching for hashed assets | A CDN would own that header |
| Cold starts | The map canvas renders before pins; "Waking up…" after 3 s | An uptime check may keep one instance warm (unverified) |
| Runtime | Node 22 in `engines` and the image, matching CI, because Node 20 reached end of life on 2026-04-30; `dotenv` gives way to `--env-file`; JSON log lines with `severity` for Cloud Logging | Nothing in the feature phases changes |

### Phase 0: prerequisites and guards

- **Land PR #110.** No server code and no new call.
- **Add one shared client test stub.** `stubApis(overrides)` and `newQueryClient()` replace the 12 hand-written `Apis` stubs, so a new API method needs one edit.
- **Remove the catch, log and rethrow blocks** in `TripsService` and `ParksService`. Typed errors then reach `toApiError` unwrapped, and each failure logs once.
- **Delete dead code:** `Home.tsx`, five unused icons, an unused server type and the `console.log` in `client/__tests__/setup.ts`. `ParksApi` narrows its HTTP `Pick` to `'get'`.
- **Reshape the trip draft into one reducer.** State groups into `picks`, `visitDate`, `details`, `route`, `editing` and `planForm`. Events are named for what the user did: `parkAdded`, `parkRemoved`, `picksCleared`, `planApplied`, `editStarted`, `editCancelled`, `draftReset`, `visitDateEdited`, `visitDateFieldClosed`, `vehicleChosen`, `nameTyped` and `planFormEdited`. `draftReset` returns one `EMPTY_DRAFT`. `currentTripId` and `resetCount` go. `useTripDraft()` exposes `visitDateField`, `updateVisitDate` and `closeVisitDateField` in place of `setVisitDate`.
- **Name each file after its export, in its kind's folder:**
  - `models/*Schema.ts` become `*Model.ts`.
  - `tripPlanner.ts`, `dayPlanner.ts` and `tripBuilder.ts` become `planTrip.ts`, `planDays.ts` and `buildTripDetails.ts`.
  - `userCommands.ts` and `tripOwnerAssignment.ts` move to `server/src/commands/`. `config/dbConfig.ts` becomes `server/src/connectDb.ts`. `components/visitOrder.ts` moves to `lib/`.
  - `UpstreamNotFoundError` extends `Error`, not `UpstreamUnavailableError`.
- **Add Stylelint guards** for `**/*.module.css` in `.stylelintrc.json`, which is not a gate file. All are built-in rules:
  - `function-disallowed-list` for `rgb`, `rgba` and `hsl`.
  - `declaration-property-value-allowed-list` so `z-index` and `font-weight` take `var(--…)` only.
  - `media-feature-name-disallowed-list` for `prefers-color-scheme`.
  - A disallowed-value rule for `var(--palette-`.
- Move 13 `rgb()` literals, 59 raw weights and the raw `z-index` values onto tokens at today's values.
- **Fix contrast.** Add `--selected-bg` and `--selected-ink`, give dark mode its own `--accent-ink`, and raise `--muted` to 4.5:1. Remove the focus ring from `h1[tabindex='-1']`.

### Phase 1: map tab UX

**Modules and seams**

| Unit | Kind | Job |
| --- | --- | --- |
| `decideToggle({ isSelected, visitDate })` | new pure function | Returns `'add'`, `'remove'` or `'needDate'` |
| `useParkToggle({ onNeedVisitDate })` | new hook in `client/src/hooks/` over `useTripDraft()` | One add rule; replaces the copies in `ParksList.tsx:62-68` and `ParksMapView.tsx:29-33`. `onNeedVisitDate(parkId)` names the pending park |
| `visitDateWindow(now)`, `isInVisitWindow(value, now)` | new pure functions in `client/src/lib/visitDate.ts` | The 7-day cap, defined once. Replace `ActionControls.tsx:15` and `Plan.tsx:50`; `useForecast` reads the same constant |
| `VisitDateField({ label })` | extracted from `ActionControls.tsx:31-99` | The one date input. Reads and sets `visitDate` through `useTripDraft()` |
| `VisitDateSheet({ onDone, onCancel })` | new component over `Sheet` | "When are you going?" with `VisitDateField`. Done stays disabled until the date is in the window |
| `ParkPreview` | new presentational component | Card layout: props in, callbacks out |
| `savedPins(parks)` | new pure function | Turns saved parks into map pins with the fields `getPins` returns; parks with no coordinates drop |
| `useExploreView()`, `mergeSearchParams` | new hook in `client/src/hooks/`; pure function in `client/src/lib/mergeSearchParams.ts` | `view` and `park` in the URL |
| `buildClusterIndex(pins)`, `clustersAt(index, zoom)` | split of `clusterPins` | The index rebuilds when pins change, not on each camera move |
| `Explore` (`client/src/pages/Explore.tsx`, renamed from `Parks.tsx`) | page | Search, chips, banners and `TripTray` once; the body switches on `view`. Owns the date sheet's open state and the pending park. The tab reads "Explore" |
| `TripTray` (`client/src/components/TripTray.tsx`) | component | Shows "Adding for <date> · Change" and takes `onChangeDate`. With a date and no picks, it shows only that line |
| `Plan` (`client/src/pages/Plan.tsx`) | page | The "Leave on" input becomes `VisitDateField`. `planForm.startDate` goes. A missing or out-of-window date blocks Plan: "Pick a Leave on date within the next 7 days" |
| `ActionControls` | component | Keeps State and Sort; Visit date leaves |

Delivery runs in three steps:
1. **Card fix** (S). The card opens `ParkDetail` and gains the heart. "+" with no date opens the date sheet, then adds. The tray gains "Adding for <date> · Change", and the Plan page's "Leave on" row becomes `VisitDateField`. Removing the early return puts the tray on the map. `/map` joins `EXPLORE` in `TabBar.tsx:16`.
2. **One Explore tab** (S). A pure `activeTab(pathname)` lights Explore on either path, and its link keeps `location.search`. In Saved mode the map reads `useSavedParks()` and draws `savedPins(parks)`, with no pins request. `showSaved` drops `q` and `state`, and any filter change drops `saved`. The header Map shortcut goes.
3. **One Explore route** (M, after the filter path). `/map` redirects to `/?view=map` with its params. One List/Map pill calls `showView`. `useScrollToTopOnNewPage` stops firing, because the path no longer changes.

Later, the phone card gains a peek height (`ParkPreview`) and an expanded one (the existing `Sheet`). Tight clusters list their parks.

**Data model and indexes.** None. New state lives in the URL and React state.

**API and status codes.** No new route. The card reads `useParksByIds([id])` and `useParkAlerts([id])`, as today.

**Authorization.** Unchanged. `/api` sits behind `requireSession` (`server/src/app.ts:45`).

**Caching.** Pins keep a 5-minute `staleTime` and `keepPreviousData`, so a toggle refetches nothing. The service worker caches no parks endpoint and no map tile.

**Scaling.** `ParksMapView` renders `MapCanvas` at once and draws pins on arrival, so a cold start no longer delays the map. Pins weigh a few tens of KB. Map loads do not rise, because the map mounts only in the map view.

**Failure modes**

| Failure | What the user sees |
| --- | --- |
| No key, failed script, `AUTH_FAILURE` | "Map unavailable" (PR #110) with "Show list", which keeps filters |
| Lazy map chunk missing after a deploy | "The map failed to load" with Reload and Show list |
| Pins request fails | The map draws; a banner offers Retry; old pins stay |
| Saved IDs or records fail to load | List and map both show "Failed to load saved parks" with Retry |
| No saved parks | List and map both read "No saved parks yet" with a link to Explore |
| Open park's record fails | The pin's name, with Retry on Details |
| `park` names an unknown park | The param drops with `replace` |
| Date sheet closes with no date | The pending park clears; nothing is added |
| Typed date outside the next 7 days | The field shows its error, the draft date clears and Done stays disabled |

**Tests**
1. Happy path on `/map?q=yose`, with `ApiProvider` stubs:
   - Tap a pin, open Details, then "+" with no date. Setting 14 Jun adds the park and shows the tray.
   - Use the tray's Change to pick 15 Jun, then add a second park. The picks carry 14 and 15 Jun.
   - The Plan page's "Leave on" shows 15 Jun. Editing it there updates the tray.
2. Parametrized over `mergeSearchParams`, `useExploreView` and `isInVisitWindow`:
   - The toggle keeps every filter.
   - A filter change resets `page`; a card open does not.
   - `/map?q=x` redirects to `/?view=map&q=x`.
   - An unknown `park` drops.
   - Entering Saved drops every filter and `page`; any filter change leaves Saved.
   - `isInVisitWindow` accepts today and day 7, and rejects yesterday and day 8.
3. Fail-closed parity for Saved: A is saved in Utah, B is saved in Arizona, and the URL is `?saved=1&state=UT&q=x`, once with `view=list` and once with `view=map`. Cards and pins are exactly A and B, and the stubbed `getParks`, `getPins` and filter-options calls never run.

Two existing tests change because their stated behaviour changes: "List returns to /" (`client/__tests__/Parks.integration.tsx:439`) and the no-date map test (`:477`).

### Phase 2: editing and deleting trips

**Modules and seams**

| Module | Change |
| --- | --- |
| new `server/src/services/tripLifecycle.ts` | Pure `lifecycleOf(trip, now, retentionMs)` returns `live`, `deleted` or `purged` |
| `TripsService` | Gains `deleteTrip`, `restoreTrip` and `renameTrip`; constructor adds `now`, which `buildRouters` holds. New methods throw typed errors and never catch to rethrow |
| `server/src/validation/trips.ts`, split from `services/requestValidation.ts` | Pure `validateTripRename(body)` and `validateTripReplace(body)`, which share a private `validateRevision` that accepts an integer of 0 or more. `validateTripReplace` runs `validateTripBody`, then `validateRevision`. `validateTripBody` stays the create check and has no `revision` |
| `TripsController.createTrip`, `updateTrip` | `createTrip` validates with `validateTripBody`. `updateTrip` validates with `validateTripReplace` and splits `revision` from the body before it builds trip details |
| `TripsService.updateTrip` | Takes `revision`, filters on it and adds 1. `createTrip` sets none, so the schema default of 0 applies |
| `server/src/errors.ts`, merging `utils/httpErrors.ts` and `utils/errorResponses.ts` | New `GoneError` and `PreconditionFailedError`, mapped to 410 and 412 in `toApiError` |
| `TripsController`, `createTripsRouter(tripsController, tripRouteController, limits)` | One router for every `/api/trips` endpoint; `tripRouteRouter.ts` goes. Adds `delete('/:tripId')`, `post('/:tripId/restore')`, `patch('/:tripId')`. The router attaches `limits.tripWrites` to each write route itself; `buildRouters` passes the limits |
| `client/src/api/TripsApi.ts` | Three methods; the HTTP `Pick` widens to add `'patch' \| 'delete'` |
| `client/src/queries/trips.ts` | `useDeleteTrip`, `useRestoreTrip`, `useRenameTrip`, and one `tripKeys` object for every trip query key |
| new `client/src/lib/httpStatusOf.ts` | Pure `httpStatusOf(error)` replaces the six copied axios status checks; `isNetworkError`, `isServerError` and `isUnauthorized` keep their names and call it |
| `server/src/types.ts` | `Trip.route` becomes `StoredRoute \| LegacyRoute`, matching the client; the cast in `tripRouteService.ts` goes |
| new `client/src/lib/evictOfflineTrip.ts` | Pure `evictOfflineTrip(tripId, cacheStorage: Pick<CacheStorage, 'open'>)` |
| `TripDraftContext` | Pure `draftWouldBeLost(draft)` over the reducer's state for the edit guard. A delete dispatches `draftReset` when the draft holds that trip |
| `client/src/App.tsx`, `pages/Trips.tsx` | `Trips.tsx` goes. `/trips` and `/trips/:tripId` become two routes, and `TripList` moves to `pages/` |

`renameTrip` exists so a name change skips `buildTripDetails`, which refetches every park's NWS forecast.

Only replace and rename check `revision`. A new trip has no revision to be stale against, so create ignores one.

**UX.**
- Edit opens an Edit trip sheet: Name, Parks and dates, and a separate Delete trip row.
- Delete acts at once and lands on My trips with "Deleted "New England weekend". Undo" in a `role='status'` bar.
- Edit with unsaved picks asks "Replace your 3 picks?". The banner names the trip, and Cancel returns to it.
- At 0 picks in edit mode, the tray offers "No parks left. Delete this trip?".

**Data model and indexes**

| Field | Default | Index |
| --- | --- | --- |
| `deletedAt?: Date` | unset | TTL `{ deletedAt: 1 }`, `expireAfterSeconds: 2592000` |
| `revision: number` | 0, set by the server | none; writes filter on unique `tripId` |

- A document with no `deletedAt` never expires ([MongoDB TTL indexes](https://www.mongodb.com/docs/manual/core/index-ttl/)).
- `lifecycleOf` treats a `deletedAt` past 30 days as purged, so reads never wait on the TTL monitor.
- The list filter `{ ownerId, deletedAt: null }` also matches a missing field. The `ownerId` index serves it.
- `revisionFilter(0)` matches `{ $in: [0, null] }`, so older trips need no migration.
- Create never reads `revision` from the body. Every PUT and PATCH adds 1.

**API and status codes**

| Request | Success | Errors |
| --- | --- | --- |
| `POST /api/trips` `{ parkSelections, ... }` | 201 `{ tripId }`, stored at `revision` 0; a `revision` in the body is ignored | 400 |
| `DELETE /api/trips/:id` | 204, again 204 if already deleted | 403 not owner; 404 missing or purged |
| `POST /api/trips/:id/restore` | 200 `{ tripId }`, also when live | 403; 404 after purge |
| `PATCH /api/trips/:id` `{ name, revision }` | 200 `{ tripId, revision }` | 400 invalid body, or `revision` missing or not an integer of 0 or more; 403; 404; 410 deleted; 412 stale |
| `PUT /api/trips/:id` `{ parkSelections, ..., revision }` | 200 `{ tripId, revision }` | as PATCH |
| `GET /api/trips/:id` and `/route` | 200 when live | 410 while deleted, `details: 'restorable'` for the owner; 404 after purge |

A retried DELETE is safe. A write to a deleted trip answers 410, so a stale offline edit cannot resurrect it.

An old PWA bundle still creates trips, because POST needs no `revision`. Its PUT carries none and gets 400, and `UpdatePrompt` offers the new version. Decision 17 keeps that 400.

**Authorization.** Ownership sits in the write filter: `{ tripId, ownerId, deletedAt: null, ...revisionFilter(rev) }`. Check and write are atomic. `whyUpdateRefused` explains a refusal as 403, 404, 410 or 412. A deleted trip answers 410 to every family member.

**Caching.**
- After a 204, `removeQueries({ queryKey: tripKeys.detail(id) })` also drops the route query. Then invalidate `tripKeys.list()` and dispatch `draftReset` if the draft holds that trip.
- No optimistic update. The Undo bar appears only after the server agrees.
- After a rename, invalidate the trip and the list. The refetch refreshes the offline copy through NetworkFirst.
- The 404, 410 and 412 branches read the status through `httpStatusOf`.
- On 412, refetch, keep the typed name, and say "This trip changed on another device".
- `evictOfflineTrip` drops the service-worker copy after a 204. Any device runs it on a 404 or 410 read.
- Delete, restore and rename are disabled while `useIsOnline()` is false.

**Scaling.** One indexed write per action and no upstream call. Tombstones are bounded by 30 days of deletes. Any instance can serve a retry.

**Failure modes**

| Failure | What the user sees |
| --- | --- |
| Response lost after DELETE | The retry gets 204, then the Undo bar |
| Undo fails | The bar stays: "Couldn't restore. Try again." |
| Phone deletes, laptop then saves | 410: "This trip was deleted", with Restore for the owner |
| Two saves from one revision | The second gets 412 and keeps its input |
| Device stays offline after delete | The cached copy with the offline note, until it reconnects |
| TTL index fails to build on M0 (unverified) | Reads answer 404 after 30 days; a `server/scripts` command clears tombstones |
| Cache API unavailable | Eviction fails quietly; the copy ages out at 50 entries |

**Tests**
1. Happy path in the ownership block of `server/__tests__/trips.integration.ts`: POST with no `revision` gives 201, PUT at revision 0 gives revision 1, DELETE 204, GET 410, list excludes, restore 200, list includes.
2. Parametrized status table through supertest:
   - repeat DELETE gives 204; another user 403; missing 404;
   - past retention gives 404 through `lifecycleOf`;
   - PUT or route on a deleted trip gives 410;
   - stale PATCH 412; PATCH or PUT without `revision` 400; a string, negative, fractional or object `revision` 400;
   - legacy trip at revision 0 accepted; POST with a `revision` in the body gives 201 stored at 0;
   - each new write route gives 429 past `TRIP_WRITES_LIMIT`.
3. Fail-closed:
   - Two PATCHes with one revision against real MongoDB: exactly one gets 200.
   - A 404 or 410 read evicts from a stub `CacheStorage` and never shows the cached itinerary.

The edit guard's test is a `draftWouldBeLost` truth table. The headless PWA check runs once: open a trip, delete it, stop the server, reload, and see the not-found page.

### Phase 3: richer park filters

| Filter | Param | Match | New `parks` fields |
| --- | --- | --- | --- |
| Park type | `type=national-park` | `designationGroup: { $in }` | `designation`, `designationGroup` |
| States | `state=UT,AZ`, up to 10 | `states: { $in }` | none |
| Activities | `act=Hiking,Stargazing`, up to 8 | `activities: { $all }` | none |
| No entrance fee | `free=1` | `entranceFeeMin: 0` | `entranceFees`, `entranceFeeMin` |
| Scenery | `scene=coast,lakes`, up to 5 | `topics: { $in }` | `topics`, renamed from `historicalRelevance` |
| Camping and RV | `camp=any` or `camp=rv` | count fields `> 0` | `camping`, `enrichedAt.campgrounds` |
| Dog-friendly | `pets=1` | `'pets.label': 'yes'` | `pets`, `enrichedAt.thingsToDo` |
| Good in winter | `winter=1` | snow activities, or winter season share ≥ 0.5 | `winter` |

The first five use `/parks` fields the catalog already fetches. The last three wait for the enrichment step. Seven designation groups cover every unit, with "Other" for blanks.

"No entrance fee" never says "Free". An empty fee list is a signal, not a guarantee, so detail links the park's fee page.

`petLabel(counts)` returns `yes` at a 0.5 share with 5 or more entries. Under 5 entries it returns `unknown`, else `limited`. Storing the label keeps the query an equality. Thresholds live in `parkVocabulary.ts`.

**UX.**
- A chip row under search starts with National Parks, No entrance fee, Dog-friendly, Camping and Coast.
- Each active filter follows as a removable chip, then "Clear all".
- A Saved chip ends the row. It switches to Saved mode, which drops every filter.
- The sheet groups options as Where, Type, Things to do, Scenery and Practical. Its footer reads "Show 23 parks".
- Zero-count options are disabled, not hidden.

**Data model and indexes.** New fields go on `parks` only, under 100 KB in all. No new index: 475 documents scan cheaply, and Congress bounds the count. Add `designationGroup`, `entranceFeeMin` and `topics` checks to `INCOMPLETE_ROW` (`server/src/services/parksCatalog.ts:10-16`). The first boot after deploy then resyncs.

**API and status codes**

```
GET /api/parks?page=1&sort=name&state=UT,AZ&type=national-park  -> 200 { parks, total }
GET /api/parks/pins?<same filters>                               -> 200 { pins }
GET /api/parks/filters?<same filters>                            -> 200 { total, options: { type: [{ value, label, count }], ... } }
```

- 400 names the allowed values when a value is unknown or a list exceeds its cap.
- Activities are checked for shape only. An unknown activity matches nothing, which saves a database read.
- 503 when the catalog is empty, through the existing `assertCatalogLoaded`.
- A single-value `state=UT` link keeps working.

**Authorization.** Behind `requireSession`. All three endpoints are user-agnostic.

**Caching.** TanStack Query keeps each normalised filter set 5 minutes with `keepPreviousData`. Chips fire at once; text keeps its 250 ms debounce. No server cache: data changes daily, and three instance caches would disagree. No service-worker rule.

**Scaling.** A filter change costs about four Atlas operations: `find`, `countDocuments`, the facet aggregate and pins. M0 then allows about 25 changes a second. How Atlas counts an aggregate is unverified.

**Failure modes**

| Failure | What the user sees |
| --- | --- |
| Unknown value in a shared URL | The client drops it on read and the page loads |
| Options endpoint fails | The sheet works without counts; "Show parks" |
| Atlas unreachable | The previous page stays, with the banner and Retry |
| A park lacks an enrichment field | It fails that filter; detail reads "No dog info" |
| New designation string | Maps to "Other"; the sync logs it once |

**Tests**
1. Happy path in `server/__tests__/parks.integration.ts` with the NPS fixture: list `total`, pins length and options `total` agree. State counts keep the first state after a second is picked.
2. Parametrized `validateParkFilters`: comma lists, lower case, an old single-state URL, over-cap lists, unknown types.
3. Fail-closed: a park with no `pets` or `camping` field never matches `pets=1` or `camp=any`.

`toParkMatch` is pure, so test 2 covers it directly. `ParksService` tests move to MongoMemoryServer, and `fakeParkCollection` goes.

### Phase 4: road-trip stops

Stops ship cheapest first: free links, then NPS data, then gated sources.

#### 4a. Per-leg links and the long-drive chip

- **Modules.** New `client/src/lib/stopLinks.ts` holds one pure function, `legLinks(from, via, to)`, which returns `{ google, apple? }`. Each point is `{ origin: 'nps' | 'google', lat, lon }`. Parks are `nps`. The trip start and end are `google`. The Google link reuses `directionsUrl` from `client/src/lib/exportTrip.ts:156`, exported. `legLinks` builds the Apple link only when `from`, `via` and `to` are all `nps`. The private builder `appleDirectionsUrl` accepts the `nps` variant alone, so a `google` point fails to compile. A leg with a park that has no coordinates gets no links. A `LegStopLinks` component renders under `Leg`, the final leg included.
- **UX.** Each drive line gains "Open this drive". A leg between two parks offers Google Maps and Apple Maps. A leg that touches the trip start or end offers "Open in Google Maps" alone. Google's app then offers "Add stop" for gas or food. `longDrive` days show "Long drive: plan a fuel and food stop".
- **Terms.** Google's [Maps service terms](https://cloud.google.com/maps-platform/terms/maps-service-terms) bar Routes and Geocoding content "in conjunction with a non-Google map". Google located the trip start and end, so neither reaches an Apple Maps link. A leg that starts or ends at either point gets the Google link alone. Maps URLs are Google's own product and incur no charge ([Maps URLs](https://developers.google.com/maps/documentation/urls/get-started)). Typed text is not an option, because trips store place IDs only.
- **Data, API, authorization.** None. Leg endpoints already arrive in the live route.
- **Caching.** `/api/trips/:id/route` is never cached, so the links vanish offline with the legs.
- **Tests.** Happy: a park-to-park leg yields both links. Parametrized: Google joins waypoints with `%7C`, and Apple repeats `waypoint=`. Fail-closed: the first, middle and last legs of round and one-way trips. A leg with a `google` point yields no Apple link. No Apple link holds a `google` coordinate.

#### 4b. Park facilities and campsites

**Modules and seams**

| Layer | File | Job |
| --- | --- | --- |
| Parsing | new `server/src/services/parkFacilitiesParsing.ts` | Pure `toFacilityPlace`, `toVisitorCenter`, `fuelInside`, `isTrustedBookingUrl` |
| Fuel notes | new `server/src/services/parkFuelNotes.ts` | Owner-reviewed table, such as Zion: fill up in Springdale |
| Service | new `server/src/services/parkFacilitiesService.ts` | `getFacilities(parkId)`, read-through with 7-day freshness |
| Models | new `parkFacilitiesModel.ts`, `campgroundModel.ts` | Two collections |
| HTTP | new controller and `createParkFacilitiesRouter(controller)` | Mounted at `/api/parks/:parkId/facilities`, wired in `buildRouters.ts` |
| Client | `ParksApi.getFacilities`, `useParkFacilities(parkId)` | 24 h `staleTime`, `networkMode: 'offlineFirst'` |
| Service worker | new `client/src/pwa/isParkFacilitiesRequest.ts` | NetworkFirst into new `CACHE_NAMES.parkFacilities` |

The service constructor takes `http: Pick<typeof axios, 'get'>`, `npsApiKey` and `now`. It also takes three narrow models:
- `facilitiesModel: Pick<typeof ParkFacilities, 'findOne' | 'updateOne'>`
- `campgroundModel: Pick<typeof Campground, 'find'>`
- `parkModel: Pick<typeof Park, 'findOne'>`

It calls `http` directly, as `ParksService` does. An NPS client class would add a seam with nothing to swap. `isParkFacilitiesRequest` uses no imports, because `generateSW` serialises it (`client/src/pwa/isTripRequest.ts:1`). Joining `CACHE_NAMES` means `clearOfflineCaches` clears it when the user changes.

**UX.** Each park card gains "In the park" with the nearest visitor centre and restrooms. A fuel note links the park's NPS page. "Camp here" lists sites, toilets, showers, water, a cell note and "Book on Recreation.gov".

**Data model and indexes**

| Collection | Writer | Shape | Index | Size |
| --- | --- | --- | --- | --- |
| `campgrounds` | `CatalogEnrichment` | `npsId`, `parkId`, `parkCode`, `name`, `lat`, `lon`, site counts, amenities, `reservationUrl`, `syncedAt` | unique `npsId`; `parkId` | about 665 rows, size not measured |
| `parkfacilities` | `ParkFacilitiesService` | `parkId`, `parkCode`, `checkedAt`, `restrooms[]`, `visitorCenters[]` | unique `parkId` | 5 to 50 KB per park (estimate) |

- The sync maps each campground's `parkCode` to a `parkId` from the `/parks` response it just fetched.
- After a complete run, `deleteMany({ npsId: { $nin: idsSeenThisRun } })` removes dropped rows. A partial run removes nothing.
- `fuelInside` and `nearestTown` are not stored. The service computes them from the stored `parkCode` when it serves a copy.
- Facilities rows exist only for opened parks. All units together stay far under 0.5 GB (estimate).

**API and status codes**

```
GET /api/parks/:parkId/facilities
200 { data: { fuelInside, restrooms, visitorCenters, campgrounds, checkedAt, campgroundsSyncedAt, stale } }
404 Park not found
503 Park facilities are unavailable   (NPS failed and nothing is stored)
```

`campgroundsSyncedAt: null` means the sync never ran. The UI then reads "Campsite info not loaded yet", never "No campgrounds".

**Authorization.** Behind `requireSession`. The response holds no user data, so the service worker may cache it.

**Caching.**
- MongoDB is the cache. A missing or stale document refreshes inside the request.
- If NPS fails or answers 429, the stored copy returns with `stale: true`.
- The service worker caches it NetworkFirst. The itinerary calls `useParkFacilities` per park, which warms the offline copy.
- No Google content enters this document.

**Scaling.** A refresh is 2 NPS calls; 30 parks a week is 60 calls. Two instances refreshing one park cost a duplicate call, and the idempotent upsert needs no lock. A read is 1 Atlas operation. No instance memory is used, so scale to zero loses nothing.

**Failure modes**

| Failure | What the user sees |
| --- | --- |
| NPS down, copy stored | The section with "Checked <date>" |
| NPS down, nothing stored | No "In the park" section |
| Bad `reservationUrl` | No button unless the host is `www.recreation.gov` or `www.nps.gov` over HTTPS |
| Fuel data unknown | No note; never "Gas available" |
| Offline, never opened | "Open this trip online once to save park info." |

NPS gas amenity names are unverified. `fuelInside` returns `unknown` unless the fuel-notes table names the park.

**Tests**
1. Happy path through supertest: a missing document fetches, stores and returns 200 with shared campgrounds.
2. Parametrized over the service: fresh, stale or missing, with NPS up, down or at 429, plus an unknown park. Errors carry no key.
3. Fail-closed: `isTrustedBookingUrl` rejects `javascript:`, `http:` and lookalike hosts, and no button renders.

#### 4c. Gated sources

- Dog-friendly and winter filters follow the enrichment step (Phase 3).
- OpenStreetMap gateway towns wait for an Overpass instance (decision 12). They would fill `gateway[]` on `parkfacilities`, queried around NPS coordinates only.
- Google search along the route needs approval (see "Google Maps Platform").

### Phase 5: palette C visual system

**The world.** The layout, Plus Jakarta Sans and the original orange stay. A cool neutral base carries three pops: cobalt, orange and mint. Cobalt marks the main action, orange marks picked parks, and mint highlights the current place. Cat touches stay small: a paw for the Home tab and on picked-park tags. The decision is `docs/decisions/2026-12-13-visual-direction-palette-c.md`.

**Modules and seams**

| Unit | Job | Does not own |
| --- | --- | --- |
| `client/src/styles/tokens.css` | `--palette-*` values and role tokens; dark mode changes role values only | Component styles |
| `shortVisitDate` and `longVisitDate` (new pure, `client/src/lib/visitDate.ts`, beside `formatVisitDate`) | `"2027-06-14"` becomes `Jun 14` and "June 14, 2027" | Rendering |
| `PickedTag` (new) | Orange tag with a paw icon and the short date, plus visually hidden full text | Where the date comes from |
| `PhotoCard` (restyled) | Credit, `srcSet` from `npsImageSrcSet`, a `priority` prop | Trip state |
| `TabBar` (restyled) | A paw icon for Home; mint marks the active tab | Routing |
| App icons | The owner's trailblzrs icon in its own colours in `client/public/icons/`: home-screen icons with their own background, a light and a dark favicon, and a Home page logo | Page content |
| Choice patterns | Two instead of five: `RadioGroup` and one segmented control | Feature logic |

**Tokens.** Role names replace look names, through the aliases already in `tokens.css`. Scales cover weight (400, 700, 800), radius, motion (120 and 240 ms) and layers. Plus Jakarta Sans stays the only font.

| Role | Light | Dark | Contrast |
| --- | --- | --- | --- |
| `--bg` | `#f4f6fa` | `#0b1020` | |
| `--surface` | `#ffffff` | `#161d2e` | |
| `--ink` | `#0f1626` | `#eef2fa` | 16.69:1 and 16.87:1 on `--bg` |
| `--ink-2` | `#3a4356` | `#c3cad8` | 9.17:1 and 11.50:1 on `--bg` |
| `--muted` | `#5a6273` | `#9aa3b5` | 6.12:1 and 6.63:1 on `--surface` |
| `--line`, `--track` | `#e3e7ef` | `#252d40` | |
| `--action` (cobalt fill) | `#2747f5` | `#2747f5` | White text 6.35:1 |
| `--on-action` (new) | `#ffffff` | `#ffffff` | 6.35:1 on `--action` |
| `--action-soft`, `--on-action-soft` | `#e8edff`, `#1d36c9` | `#1a2350`, `#b4c1ff` | 7.42:1 and 8.58:1 |
| `--action-text` | `#2747f5` | `#8ea2ff` | 5.87:1 and 7.90:1 on `--bg` |
| `--action-strong` | `#1d36c9` | `#4a66ff` | White text 8.67:1 and 4.53:1 |
| `--pick` (orange fill, new) | `#ff6b2c` | `#ff6b2c` | `--on-pick` text 6.36:1 |
| `--pick-text` (new) | `#b8460f` | `#ff9a6b` | 4.95:1 and 9.09:1 on `--bg` |
| `--highlight` (mint fill, new) | `#7be3c3` | `#7be3c3` | `#0f1626` text 11.71:1 |
| `--selected-bg` | `#0f1626` | `#eef2fa` | `--on-selected` 18.06:1 and 16.52:1 |
| `--inverse-bg` (tab bar) | `#0f1626` | `#1e2638` | `--on-inverse` 18.06:1 and 15.11:1 |

The pick and highlight fills keep dark text in both modes. Their `--on-pick` and `--on-highlight` tokens stay `#0f1626`. `THEME_COLOR` in `client/vite.config.ts` and the `theme-color` metas in `client/index.html` move to `#f4f6fa` and `#0b1020`.

**Contrast fixes in the value swap.** These token pairs in `client/src/**/*.module.css` fail with palette C. They change in the same PR:

| Rule | Pair | Light today, palette C | Dark today, palette C | Fix |
| --- | --- | --- | --- | --- |
| `.active-stop` (`client/src/components/TripMap.module.css:23`) | `--ink` on `--accent` | 6.53, 2.84 | 2.55, 5.66 | Text uses `--on-action`, white: 6.35:1 in both modes |
| Plan slider thumb (`client/src/pages/Plan.module.css:217`) | `--accent` on `--track` | 2.38, 5.12 | 4.85, 2.16 | The dark thumb uses `--action-text`: 5.73:1 |

**Naming rules.**
1. A name says its role, not its look: `--action`, never `--cobalt`.
2. Text on a fill uses `on-`; a colour used as text uses `-text`.
3. Only `tokens.css` reads `--palette-*`.
4. Each new text or state colour lands with its contrast pair in the test.

**Rollout.**
1. Guards and contrast fixes (Phase 0).
2. Role names with aliases, such as `--dark: var(--inverse-bg);`. The last migration PR deletes the aliases, and Stylelint bans the old names.
3. The value swap: palette, radii and weights in one PR. It removes the 500 and 600 font files and maps their 30 uses to 400 or 700. One `git revert` undoes it.
4. Signature components, each test first: `PickedTag`, the paw tab and the app icons.
5. Voice, designed states and empty-state art.

**Data model, API, authorization.** None. A manual light and dark toggle is parked, because it needs a stored preference.

**Caching and budget**

| Asset | Today | Budget |
| --- | --- | --- |
| Precache total | 716.1 KiB | ≤ 700 KiB |
| Precached fonts | 60.5 KB | ≤ 37 KB; three weights are 36.0 KB |
| CSS gzip | 19.8 KB | ≤ 22 KB |
| Main JS gzip | 179.7 KB | small growth from new visual components accepted (owner, 2026-12-16); won back by route code-splitting |
| First-viewport images at 390 px | 1000 px hero and shelf | ≤ 500 KB (owner decision, 2026-12-15) |

- Shelf cards in `client/src/components/ParksList.tsx` are 160 px wide below 1024 px. They offer a `srcSet` of 480w and 800w with matching `sizes`. The 480w photo is about 1.7x after the `object-fit: cover` crop.
- The featured card loads eagerly with `fetchpriority='high'`, through the `priority` prop on `PhotoCard` (`client/src/components/PhotoCard.tsx`). Below 768 px its `sizes` caps phones at the 1000w photo.
- The paw and tags are inline SVG and CSS, with no asset bytes.
- A separate back-end PR serves hashed `assets/` with `maxAge: '1y', immutable: true`. Today `express.static` sets no `maxAge` (`server/src/app.ts:73`). It depends on the deployment.

"Today" is `main` at `d44fb24`, and the precache figure is the one Workbox prints. That figure leaves out the four icons and the manifest, about 35 KB. Dropping the 500 and 600 files saves 24,500 bytes, about 23.9 KiB. That brings the precache to about 692 KiB.

The budget starts as a PR checklist line. Automating it touches `.github/workflows/`, a gate file, so it needs its own PR.

**Scaling.** All cost is in the browser. The fonts weigh 24.5 KB less than today.

**Failure modes**

| Failure | What the user sees |
| --- | --- |
| Fonts miss the precache | System fonts, with `font-display: swap` |
| Reduced motion set | No motion; tags and tabs simply change |
| Screen reader | The full visit date as text, not the paw |
| Orange or mint used alone as a signal | Never: each tag also carries text |

**Tests**
1. Happy path: `PickedTag` renders `Jun 14`, with hidden text "Visiting June 14, 2027".
2. Parametrized: a Jest test reads `tokens.css` and checks each listed pair in light and dark. Body text needs 4.5:1; large text and state need 3:1.

A short `docs/design/DESIGN.md` explains tokens, naming, components, the budget and how to add a token. It supersedes `docs/design/ui-sketch.html` as the reference.

## Google Maps Platform

**No feature in Phases 0 to 5 adds a billed Google call.** Per-leg links are Maps URLs, which incur no charge.

### New billed calls, each needing owner approval

| Call | API and SKU | When it fires | How often | Status |
| --- | --- | --- | --- | --- |
| Desktop split view | Maps JavaScript API, Dynamic Maps | One map load per desktop Explore visit | 10,000 free a month, then $7.00 per 1,000 | **Needs owner approval** |
| Search along route | Places API (New) Text Search Pro | A tap on one category for one leg | One per tap, capped at 4,000 a month; 5,000 free, then $32.00 per 1,000 | **Needs owner approval** |
| Per-leg polyline for that search | Routes API, `routes.legs.polyline` added to the reopen mask | Each trip open | As today's reopen; SKU impact unverified | **Needs owner approval** |
| Map pin restyle | Maps JavaScript API | Each map load | Billing impact unverified | **Needs owner approval** beyond marker CSS |
| Per-park drive time | Routes API | Once per Explore card | Per card shown | Dropped |

Prices come from [Google Maps Platform pricing](https://developers.google.com/maps/billing-and-pricing/pricing). A separate SKU for search along route is unverified.

If search along route ships, its cap lives in MongoDB, because rate limits are per instance. A `googleusage` collection holds `{ sku, month, count }`. An atomic `$inc` runs before each call. Past the cap the API answers 429, and the UI falls back to the per-leg link. The request is a POST, so the service worker never caches it.

### Rules this design keeps

- Trips store place IDs only. No new trip field holds Google content.
- The service worker never caches `/api/trips/*/route`, `/api/geocode*`, `/api/plan` or map tiles. The new rule matches only `/api/parks/:parkId/facilities`.
- NPS markers on the Google trip map are allowed.
- No Apple Maps link carries a Google-derived coordinate or address. A leg that touches the trip start or end gets a Google Maps link alone.
- OpenStreetMap queries use NPS coordinates only.

## Decisions

1. One filter query path serves list, pins and counts.
2. The catalog sync owns cross-park NPS datasets, including the shared `campgrounds` collection. The facilities service reads it. Each collection has one writer.
3. Background jobs use the lightest trigger first: TTL index, request, boot, then at most one `catalog-sync` job. The timer goes.
4. Explore state lives in the URL, including the selected park. Saved is an exclusive mode in the URL.
5. Visit date lives in the trip draft and has one field. The date sheet, the tray and the Plan page share it.
6. No shared `StopsSource` interface.
7. Trip delete is soft, with a 30-day TTL, Undo and 410. Clients evict the offline copy on any 404 or 410.
8. Trip updates carry `revision` and creates do not; a stale update answers 412.
9. PR #110 lands before the map card work.
10. Role-token aliases land before new Explore UI.
11. The layered architecture stays, fixed in place, as `docs/decisions/2026-12-13-keep-the-layered-architecture.md` records. New files follow its two naming rules.

Existing records still bind, among them `2026-12-06-google-content-not-stored.md` and `2026-12-06-family-accounts.md`. Decisions 2 and 3 amend `2026-12-06-sketch-gaps.md`. Open question 7 would revise it too.

## Open questions

Owner decisions, each with a recommendation. Items marked Decided are settled; the owner accepted their recommendations on 2026-12-13.

1. **Background jobs.** Approve the `catalog-sync` job and Cloud Scheduler, or keep boot sync only. Recommend approving with the deployment; ship on boot sync until then.
2. **Tab bar.** Decided: three tabs. The map is a view of Explore.
3. **Map peek card.** Decided: the card adds details and a heart.
4. **National Parks chip default.** Decided: off, so a bare URL still means everything.
5. **Activity filter.** Decided: it returns.
6. **Visual direction.** Decided: palette C with the owner's trailblzrs icon (`docs/decisions/2026-12-13-visual-direction-palette-c.md`).
7. **Weather on Explore.** Keep none, or add a free NWS line and badge. Recommend keep none until after the signature step.
8. **Per-park drive time.** Recommend leave out; the mock line is sample data.
9. **Desktop split view** (Dynamic Maps, one load per desktop visit). Recommend approve when the work starts.
10. **Search along route** (Text Search Pro, per tap, capped). Recommend park; per-leg links cover the need.
11. **Map pin restyle.** Recommend marker CSS only until billing is checked.
12. **OpenStreetMap gateway data.** Recommend skip until campsites ship.
13. **"Who's coming".** Recommend deciding after delete ships.
14. **Calendar feed with a secret-token URL.** Recommend not now.
15. **Display font.** Decided: Plus Jakarta Sans stays, so no condensed display face.
16. **Fuel cost travellers default.** Recommend 2 instead of 7.
17. **Old app versions.** Decided: a PUT with no `revision` gets 400. About five people use the app, and `UpdatePrompt` offers the new bundle. An unchecked PUT replaces the whole trip and can drop parks.

Also open: which build showed the owner no map card. Pins became clickable on 2026-12-12, and an older PWA bundle may have been running.

## Unverified claims

- How Atlas counts batched writes and aggregates against 100 operations a second.
- Whether Atlas M0 builds the TTL index from Mongoose's startup `createIndexes`.
- Whether boot sync finishes on Cloud Run before CPU throttles, and whether an uptime check keeps an instance warm.
- Cloud Scheduler and Cloud Run jobs free-tier figures.
- NPS gas amenity names, `/visitorcenters` fields, and the `parkCode` filter on `/campgrounds`.
- Campground and facilities document sizes.
- Whether Dynamic Maps counts a load per map instance, and the billing impact of pin restyles.
- A separate SKU for search along route, and the effect of `routes.legs.polyline` on the Routes SKU.
- Whether a Workbox `fetchDidSucceed` plugin survives `generateSW` serialisation.

## Parked

- **Lifting the 7-day visit-date cap.** It needs a far-date weather source; Open-Meteo was discussed.
- **Per-day campground pick.** It adds a trip write path across collections. Ship the read-only list first.
- **Undo last edit, "Updated 2 h ago" and print itinerary.** Trip follow-ups outside these areas.
- **Wheelchair-accessible filter.** 52 of 62 national-park units qualify; show NPS text in detail instead.
- **Short stop or full day filter.** No NPS field states visit length.
- **EV charging.** The app supports only gasoline and diesel.
- **Parks along my route.** It needs Google route geometry.
- **Filtering in the browser.** Revisit if cold-start taps annoy users.
- A share postcard image, and swipe-to-delete on My trips.
- **Manual light and dark toggle.** It needs a stored preference.

## Left to the builder

- Chip order after National Parks, and the top 12 activities.
- Exact copy, within the voice rules.
- Fixture slices from recorded NPS responses.
- Pet and winter thresholds in `parkVocabulary.ts`.
- Sync write batch size, starting at 100.

TL;DR: land PR #110, fix the map card and trip delete, share one filter and NPS path, then roll out palette C.
