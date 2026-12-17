# Final design and UX audit, 2026-12-16

Audit of `origin/main` at `92380fe`, after the photo budget, the paw tab, the picked tag, the empty-state van and the voice and designed states merged. Issue #310.

## Verdict

The app is consistent across every screen at 390 and 1280 px, in light and dark mode. Measured contrast, tap targets and keyboard order pass nearly everywhere. The audit found 4 `issue` findings, 4 `suggestion` findings and 2 `thought` findings. None blocks a release. F1 to F6 are fixed on `main`. F7 and F8 remain proposed work.

## Method

- **Data.** The real Express app ran on an in-memory MongoDB. The repo's catalog sync loaded 24 park rows through `ParksCatalog` and `CatalogEnrichment`. NPS, NWS, Google and fueleconomy.gov answered from a local stub. Three trips and five favourites came from the real `POST /api/plan` and `POST /api/trips`. Park photos were generated landscapes, because NPS photos were not available offline. The harness lives outside the repo.
- **Browser.** Headless Chrome over CDP, with a fresh profile. Each capture used 390 x 844 or 1280 x 900 and `prefers-color-scheme` light or dark.
- **Screens.** 26 scenes at 4 variants, 104 captures: Explore, filters sheet, empty search, empty filter, park detail, picks with the tray, Plan empty and filled, My trips (upcoming, past, empty), itinerary (top and scrolled), sign-in (empty and wrong password), 404, trip 404, trip 410, three loading states and four error states.
- **Contrast.** A script walked every visible text node and composited its colour and background alpha through every ancestor. It applied the WCAG 2.x formula and the 4.5:1 and 3:1 thresholds. Text over photos was calculated separately.
- **Tap targets.** The script measured every visible link, button, input and `tabindex` element against 44 x 44 px.
- **Keyboard.** 28 `Tab` presses per screen on Explore, Plan, My trips, an itinerary and sign-in, in both modes. Each stop recorded `:focus-visible`, the outline and the outline contrast.
- **Checked against.** `docs/design/2026-12-13-next-features.md` (Phase 5), `docs/design/voice-and-states.md`, `docs/decisions/` and `CLAUDE.md`.

## What passed

| Check | Result |
| --- | --- |
| Text contrast, all captured screens | 0 failures outside disabled controls. Disabled controls are exempt under WCAG 1.4.3. |
| White text on a photo card | At least 8.5:1 in the worst case: a white photo under the 70 percent black shade (`PhotoCard.module.css`). |
| Tap targets | Every visible control is at least 44 x 44 px. The native radio inputs measure 1 x 1 px, and their labels measure 171 x 44 px. |
| Horizontal overflow | None at 390 or 1280 px on any screen. |
| Focus visible | Every stop on all five screens matched `:focus-visible`. The tab order follows reading order. Date inputs rely on the browser's own field highlight. |
| Reduced motion | `LoadingSkeleton.module.css:40` and `EmptyStateArt.module.css:100` set `animation: none`. |
| Voice rules | No `please`, `successfully`, `oops`, `Retry`, `Loading...` or `Failed to` string remains in `client/src`. |
| Designed states | Empty, 404, trip 404, trip 410, loading, server error and offline error match `voice-and-states.md` in wording and layout. |
| Budgets | Precache 635.15 KiB (budget 700). Main JS 165.74 kB gzip. Main CSS 10.40 kB gzip (budget 22). Latin fonts, three weights, 35,956 B (budget 37 KB). |
| Page headings | Every screen has one `h1`, except the loading and error states (F6). |

## Findings

### Issues

**F1. `issue (non-blocking)`: the tab bar focus ring measures 2.84:1 in light mode.**
Fixed in PR 317.
The design requires 3:1 for state: "Body text needs 4.5:1; large text and state need 3:1" (`docs/design/2026-12-13-next-features.md`, Phase 5 tests). `base.css:83` draws `2px solid var(--accent-text)`, which is `#2747f5`. The tab bar is `#0f1626`. The ratio is 2.84:1. Dark mode passes at 6.31:1. Evidence: ![Light tab bar, Explore focused](images/tabbar-focus-ring-390-light.png)

**F2. `issue (non-blocking)`: a sheet's title, close button and apply button scroll out of view.**
Fixed in PR 322.
`Sheet.module.css` has no `position: sticky`, and `Sheet.tsx` puts the header inside the scrolling dialog. The filters sheet is 2,903 px tall in a 717 px window. "Show 24 parks" sits only at the top. After a scroll to the Practical section, no apply or close control is on screen. Escape and a tap on the backdrop still close it. Evidence: ![Filters sheet scrolled to the end](images/filters-bottom-no-apply-390-dark.png)

**F3. `issue (non-blocking)`: an empty search result still shows pagination.**
Fixed in PR 320.
A search for `zzzz` shows "No parks match that search." and then "Page 1" with previous and next buttons. `voice-and-states.md` E4 and E5 describe an inline message only. Evidence: ![Empty search with pagination](images/empty-search-pagination-390-light.png)

**F4. `issue (non-blocking)`: the "Adding for" chip covers the Previous page button at the end of Explore.**
Fixed in PR 320.
With a park picked, the chip is 44 px tall at y 656, and "Previous page" is a 44 x 44 px button at x 115, y 668. The page scroll stops with the two overlapping. `--bar-clearance-bottom` clears the 84 px tray and not the chip. Evidence: ![Previous page hidden by the chip](images/pagination-under-chip-390-light.png)

### Suggestions

**F5. `suggestion`: the disabled "Plan my route" button is see-through.**
Fixed in PR 319.
It uses 0.45 opacity, so the car card's "Sienna 2WD" and "Change" show through it. Disabled controls are exempt from contrast rules. The overlap still reads as a rendering error. A solid disabled fill would avoid it. Evidence: ![Plan with docked button](images/plan-docked-cta-390-light.png)

**F6. `suggestion`: the error states drop the page heading.**
Fixed in PR 318.
`/trips` and `/trips/:id` with a 500 show only the error card. The page has no `h1`, and "My trips" and the account buttons disappear. The script measured `h1: []` on both. A screen reader user hears no page title. Evidence: ![My trips after a 500](images/trips-error-no-heading-390-light.png)

**F7. `suggestion`: finish the Phase 5 token migration.**
`tokens.css` still defines 14 old look names under "Old look names, kept until every module reads the role names". CSS modules use them in 137 places: `--ink` 20, `--muted` 37, `--dark` 17 and `--on-dark` 15, among others. Phase 5 rollout step 2 says "The last migration PR deletes the aliases, and Stylelint bans the old names."

**F8. `suggestion`: write `docs/design/DESIGN.md`.**
Phase 5 promises "A short `docs/design/DESIGN.md` explains tokens, naming, components, the budget and how to add a token." The file does not exist. `docs/design/` holds the two design docs, `ui-sketch.html` and `images/`.

### Thoughts

**F9. `thought (non-blocking)`: the sign-in screen has no logo.**
The cat-van appears on Explore, the 404 page and the empty states. Sign-in shows the word "Trailblzrs" alone. Phase 5 requires the logo on the Home page only, so this is a choice.

**F10. `thought (non-blocking)`: the 0-count chips fill the filters sheet.**
With 24 parks in 16 states, most state chips show a 0 count. The chips are disabled and exempt from contrast rules. Real NPS data fills most of them. Hiding empty states is an option if the live catalogue shows the same.

## Unproven

- **`question (non-blocking)`: the map views.** There is no `VITE_GOOGLE_MAPS_BROWSER_KEY` in this session. The Explore map, the trip map and the route map were not checked. Only the R6 fallback, "The map can't load right now. Your parks and dates still work.", was seen. Its layout is correct at 390 and 1280 px.
- **`question (non-blocking)`: the length of "Camp here" with real data.** `CampHere` in `InThePark.tsx:91` lists every campground with no cap, and each lists five label and value pairs. With 13 to 14 sample campgrounds per park, a four-park itinerary ran 17,023 px at 390 px. The campground counts were invented for this audit, so the real length is unknown. A real trip to Yosemite and Sequoia would show it.
- **`question (non-blocking)`: the offline banner.** `OfflineNotice` for C1 and C2 shows only when the session request fails. A warm session that goes offline gave the correct "Not saved on this phone yet" card on `/trips` and no banner. Reproducing C1 and C2 needs a cold start with a dead network.
- **`question (non-blocking)`: sign-in S1.** The network failure text "Couldn't reach Trailblzrs..." was not triggered. The wrong-password text, "That email and password don't match.", was seen.
- **`thought (non-blocking)`: the service worker.** The dev server runs no service worker. The update prompt (K1), offline reloads and the install flow were not run.
- **`thought (non-blocking)`: text over real photos.** The worst-case calculation passes. NPS photos were not on screen.
- **`thought (non-blocking)`: assistive technology and iOS Safari.** No screen reader and no real device ran.

## Parked review of 2026-12-06

Each item rechecked against `origin/main` at `92380fe`.

| # | Finding | Status | Evidence |
| --- | --- | --- | --- |
| 1 | No composition root; services built at import; `createApp` takes no deps | Fixed | `server/src/buildRouters.ts` builds the request path. `server/src/index.ts` is the entry point. `AppDeps` in `server/src/app.ts` carries `auth`, `routers`, `clientDist` and `corsOrigin`. `git grep process.env server/src` finds no read outside `index.ts`. Test spying on prototypes was not rechecked. |
| 2 | Errors through `res.locals`; Express 4 | Fixed | `server/src/middleware/errorHandler.ts` is mounted last in `app.ts`. `package.json` pins `express ^5.3.0`. `res.locals` now carries only the signed-in user. |
| 3 | Domain types duplicated in client and server; no workspaces | Open by decision | `docs/decisions/2026-12-13-keep-the-layered-architecture.md` keeps separate type files and rejects a shared package. Six of seven sampled types (`ParkSelection`, `Forecast`, `Place`, `TripRoute`, `StoredRoute`, `VehicleSettings`) are declared on both sides. |
| 4 | Trip create needs a prior `GET /api/parks`; unknown `parkId` gives 500 | Fixed | `index.ts` runs `syncIfStale` at boot. `tripsController.ts:120` throws `ValidationError('Unknown park IDs')`. |
| 5a | Global trip list with no auth | Fixed | `app.ts` mounts `requireSession` on `/api`. Trips belong to their owner (`docs/setup.md`, "Accounts"). |
| 5b | Client-supplied `route` stored unvalidated | Fixed | `requestValidation.ts:147-168` validates each `route` field. `routeListsOnlyParks` at line 263 ties the route to the picked parks. |
| 5c | Forecasts never refreshed | Fixed | The client reads `/api/forecast` through `useForecast` on every trip view. The itinerary showed live temperatures for each day. |
| 5d | Offline note driven by online and offline events | Open in part | `AuthGate.tsx:35` now keys the banner to a failed session request. `AuthGate.tsx:85` still reads `useIsOnline`, which follows TanStack's `onlineManager` and so the browser's online and offline events. |
| 5e | No rate limiting on the OSRM and Geoapify proxies | Fixed | `git grep` finds neither name in `server` or `client`. `rateLimits.ts` limits geocode, plan, trip route, trip writes and favourite writes per user. |
| 5f | "No IndexedDB" rule against Workbox `maxEntries` | Fixed | `CLAUDE.md` now allows "the service worker's Cache Storage and Workbox's own cache metadata". |
| 6 | Spec drifted from plan | Fixed, one residue | The design has Goal 7 and a Phase 5 section. The accent colour and the Google keys are in `docs/decisions/`. The "Current state" section still cites `pages/Parks.tsx`. That file is now `pages/Explore.tsx`. |

## Proposed issues

Findings that need code, with their status on `main`.

| # | Title | From | Status |
| --- | --- | --- | --- |
| P1 | Raise the tab bar focus ring to 3:1 in light mode | F1 | Fixed in PR 317 (issue 312) |
| P2 | Pin the sheet header, and the filters apply button, while the sheet scrolls | F2 | Fixed in PR 322 (issue 314) |
| P3 | Hide pagination when a list has no results | F3 | Fixed in PR 320 (issue 316) |
| P4 | Clear the "Adding for" chip above the last page's pagination | F4 | Fixed in PR 320 (issue 316) |
| P5 | Give disabled docked actions a solid fill | F5 | Fixed in PR 319 (issue 315) |
| P6 | Keep the page heading on load-error states | F6 | Fixed in PR 318 (issue 313) |
| P7 | Delete the legacy token aliases and ban them in Stylelint | F7 | Open |
| P8 | Write `docs/design/DESIGN.md` and refresh the design doc's "Current state" | F8 and parked item 6 | Open |

TL;DR: the finished app passes contrast, tap-target and keyboard checks nearly everywhere. F1 to F6 are fixed; the token migration and `DESIGN.md` (F7, F8) remain open. The map views and real-photo text need a Google key and real photos to check.
