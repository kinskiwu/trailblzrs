# Voice, designed states and empty-state copy

Phase 5, step 5 of `docs/design/2026-12-13-next-features.md`. Status: approved by the owner, 2026-12-16. The owner approved the seven voice rules, all 42 strings as written, `Packing the van` on the save button, no eyebrow above the Explore heading, and the `--motion-sweep: 1400ms` token. Line numbers are from `origin/main` at `0fede0b`.

The look is "modern, simple yet pop" (`docs/decisions/2026-12-13-visual-direction-palette-c.md`). The voice follows it: plain first, friendly second, one small cat touch where it fits.

## Voice rules

1. **Plain words first.** Say the thing, then add warmth only if it costs no extra words.
   Example: `Where to, Dev?` stays.
2. **Errors say what happened, then what to do.** One short sentence each.
   Example: `Couldn't load your trips. Check your connection, then try again.`
3. **Never show raw errors.** No status codes, no `error.message`, no "failed to". Every failure maps to one of three kinds: offline, server, or unknown.
   Example: `Failed to load trips: Request failed with status code 500` becomes `Your trips won't load right now. Trailblzrs is having trouble. Try again in a minute.`
4. **Ban "please", "successfully", exclamation marks and "oops".** Success is a fact, not a cheer.
   Example: `Trip saved`, never `Trip saved successfully!`
5. **Use the user's words, one word per thing.** A trip is a trip, a park is a park. "Try again" is always the retry label, never "Retry".
   Example: `Try again` on every error button.
6. **An empty state invites one action.** A short line that says what goes here, and one button.
   Example: `Your first trip starts with a park.` with the button `Pick parks`.
7. **Keep it short, and put the charm in the art.** Sentences run 12 words or fewer, with contractions and sentence case. The cat-van carries the charm. At most one pun per screen.
   Example: `Packing the van` on the save button, and no other pun on that screen.

## String inventory

42 sites. The tables show today's text and the proposal. Bold ids mark the largest user-facing improvements.

### Loading (8 sites)

Each plain "Loading..." becomes a skeleton shaped like the content. The new text is the hidden accessible label.

| # | File:line | Today | Proposed |
| --- | --- | --- | --- |
| L1 | `components/AuthGate.tsx:79` | `Loading...` | App skeleton, label `Opening Trailblzrs` |
| L2 | `components/ParksList.tsx:75` | `Loading...` | Park-card skeleton, label `Loading parks` |
| L3 | `components/ParksList.tsx:178` | `Loading...` (between pages) | The previous page stays on screen while the next one loads. The park-card skeleton, label `Loading parks`, shows only when that page was empty. |
| L4 | `components/ParksMapView.tsx:45` | `Loading...` | Map skeleton, label `Loading the map` |
| L5 | `components/ParksMapView.tsx:63` | `Loading map...` | Map skeleton, label `Loading the map` |
| L6 | `components/TripRouteMap.tsx:86` | `Loading map...` | Map skeleton, label `Loading the map` |
| **L7** | `pages/TripList.tsx:115` | `Loading...` | Trip-card skeletons, label `Loading your trips` |
| L8 | `pages/Itinerary.tsx:296` | `Loading...` | Itinerary skeleton, label `Loading your trip` |

### Empty (9 sites)

| # | File:line | Today | Proposed |
| --- | --- | --- | --- |
| **E1** | `pages/TripList.tsx:165` | `No trips yet` and link `Pick some parks` | Heading `Your first trip starts with a park.` Body `Pick a few places and we'll map the drive.` Button `Pick parks` |
| E2 | `pages/TripList.tsx:170` | `No upcoming trips.` / `No past trips.` | `Nothing coming up.` `Plan the next one from Explore.` / `No past trips yet.` |
| E3 | `components/SavedParksNotice.tsx:21` | `No saved parks yet` and link `Explore parks` | Heading `Nothing saved yet.` Body `Tap the heart on a park to keep it here.` Button `Explore parks` |
| E4 | `components/ParksList.tsx:180` | `No parks match your search.` | `No parks match that search.` `Try a shorter name or fewer filters.` |
| E5 | `components/ParksList.tsx:181` | `No parks found.` | `No parks match these filters.` `Clear a filter to see more.` |
| E6 | `pages/Plan.tsx:276` | `No parks selected. Pick parks first.` | `Pick a park to plan a route.` Link `Pick parks` |
| E7 | `components/TripTray.tsx:61` | `No parks left. Delete this trip?` | `No parks left in this trip. Delete it, or add a park.` |
| E8 | `components/ItineraryTimeline.tsx:230` | `No trip details available.` | `No itinerary yet. Plan the route to see each day.` It shows when `tripDetails` is empty, which the server allows for a trip whose last park was removed |
| E9 | `components/ItineraryTimeline.tsx:45` | `No forecast yet. NWS forecasts cover about the next 7 days.` | `No forecast yet. Forecasts reach about 7 days ahead.` |

### Errors (12 sites)

`ErrorNotice` picks the wording from the failure kind. The subject is the thing that failed, such as `your trips`.

| Kind | Title | Body |
| --- | --- | --- |
| offline | `Not saved on this phone yet` | `Connect to load {subject}.` |
| server (5xx) | `{Subject} won't load right now` | `Trailblzrs is having trouble. Try again in a minute.` |
| unknown | `Couldn't load {subject}` | `Check your connection, then try again.` |

Each kind ends with a `Try again` button.

| # | File:line | Today | Proposed |
| --- | --- | --- | --- |
| **R1** | `pages/TripList.tsx:103` | `Failed to load trips: Request failed with status code 500` | `ErrorNotice`, subject `your trips` |
| R2 | `components/ParksList.tsx:71` | `Failed to load parks. Please try again.` | `ErrorNotice`, subject `parks` |
| R3 | `components/ParksMapView.tsx:41` | `Failed to load parks. Please try again.` | `ErrorNotice`, subject `parks` |
| R4 | `components/SavedParksNotice.tsx:10,16` | `Failed to load saved parks` and `Retry` | `ErrorNotice`, subject `your saved parks` |
| R5 | `components/ParksMapView.tsx:59` | `The map failed to load` | `The map didn't load.` `Check your connection and reload.` |
| R6 | `components/MapCanvas.tsx:37` | `Map unavailable` | `The map can't load right now.` `Your parks and dates still work.` |
| R7 | `components/CarPicker.tsx:139` | `Could not load car data. Try again later.` | `Couldn't load car data. Try again in a minute.` |
| R8 | `pages/Explore.tsx:25,157` | `Failed to create trip. Please try again.` and `Retry` | `Couldn't create the trip.` and `Try again` |
| R9 | `pages/Plan.tsx:526` | `Could not plan the route. Try again.` | `Couldn't plan the route. Try again.` |
| R10 | `pages/Plan.tsx:60` | `Route planning is unavailable right now. You can still pick dates by hand.` | `Route planning is down for now. You can still pick dates by hand.` |
| R11 | `pages/Itinerary.tsx:277` | `This trip hasn't been opened on this device yet. Connect to load it.` | `ErrorNotice` offline kind, subject `this trip` |
| R12 | `lib/staleTrip.ts:1` | `This trip changed on another device` | `This trip changed on another device. Review the latest, then try again.` |

### Offline and server-down banners (3 sites)

Today the banner reads "Server unavailable: showing the last copy loaded on this device". Under it, the page reads "Failed to load parks". The two contradict each other. The design splits the jobs:

- The banner says why, once, and never claims what the page shows.
- The page says what it has. An `ErrorNotice` on a page with nothing saved uses the offline kind, `Not saved on this phone yet`.
- One `OfflineNotice` component replaces three copies of the same string.

| # | File:line | Today | Proposed |
| --- | --- | --- | --- |
| **C1** | `components/AuthGate.tsx:14` | `Offline: showing the last copy loaded on this device` | `You're offline. Anything you've opened before still works.` |
| **C2** | `components/AuthGate.tsx:16` | `Server unavailable: showing the last copy loaded on this device` | `Trailblzrs can't be reached right now. Anything you've opened before still works.` |
| C3 | `pages/TripList.tsx:191`, `pages/Itinerary.tsx:405` | The C1 text, repeated | `OfflineNotice` with the C1 text |

### The 404 and 410 pages (4 sites)

| # | File:line | Today | Proposed |
| --- | --- | --- | --- |
| **N1** | `pages/NotFound.tsx:19,24` | Heading `Page not found`. `The page you are looking for does not exist.` Link `Back to Home` | Heading `We can't find that page.` `The link may be old or mistyped.` Button `Go home`. The document title stays `Page not found` |
| N2 | `pages/Itinerary.tsx:251` (404) | `This trip doesn't exist or isn't shared with you.` | `We can't find this trip.` `It may have been deleted, or it isn't shared with you.` Button `Go to My trips` |
| N3 | `pages/Itinerary.tsx:268` (410) | `This trip was deleted` | `This trip was deleted.` `Restore it to get it back.` Button `Restore`. The body and button show only when the viewer can restore. The `Back to Trips` link stays, because the tab bar is hidden on trip pages |
| N4 | `pages/Itinerary.tsx:269` | `Couldn't restore. Try again.` run on after the line above | Its own line under the notice, same words |

### Sign-in (1 site)

| # | File:line | Today | Proposed |
| --- | --- | --- | --- |
| S1 | `components/SignInForm.tsx` | `Couldn't sign in. Try again in a moment.` for every failure except 401 and 429 | Network failure: `Couldn't reach Trailblzrs. Check your connection and try again.` Other: unchanged |

### Success notices and labels (5 sites)

| # | File:line | Today | Proposed |
| --- | --- | --- | --- |
| K1 | `components/UpdatePrompt.tsx:15` | `Update available` | `A new version is ready` |
| K2 | `pages/Explore.tsx:175` | `Packing your virtual backpack..` (typo) | `Packing the van` |
| K3 | `pages/Explore.tsx:256` | Eyebrow `Plan your next road trip` | Remove |
| K4 | `pages/Plan.tsx:396` | `Combined` | `City and highway` |
| K5 | `components/ParkDetail.tsx:41` | `Historical relevance` | `History` |

### Already in voice, no change

These obey every rule and stay as they are:

- `Trip saved`, `Changes saved` (`lib/saveNotice.ts:1`), `Link copied` (`components/ExportMenu.tsx:60`), `Deleted "{name}".` (`pages/TripList.tsx:61`) and `Renamed to "{name}".`.
- `That email and password don't match.`, `Too many tries. Wait a few seconds, then try again.` and the admin line (`components/SignInForm.tsx`).
- `Couldn't sign out. Try again when you're online.` (`components/AccountSheet.tsx:6`) and `Too many saves. Wait a minute and try again.` (`queries/favorites.ts:10`).
- `Couldn't delete. Try again.` and `Where to, Dev?` (`pages/Explore.tsx:43`).

## Designed states

New components go in `client/src/components/` with CSS Modules (`docs/decisions/2026-12-06-css-modules-for-new-components.md`). Every colour is a role token, never a `--palette-*` value. Dark mode needs no extra rules, because the role tokens already change.

### Loading: `LoadingSkeleton`

- **Shape.** Skeletons match the real content, so the page does not jump when data arrives. Variants: `trip-card` (210 px, then 150 px, the sizes `TripList.tsx:27` already uses), `park-card`, `itinerary` and `map`.
- **Text.** None on screen. The wrapper has `role='status'` and an `aria-label` from the table above.
- **Focus.** The wrapper takes the same `ref` and `tabIndex={-1}` that the page's loading message takes today, so heading focus on navigation still works.
- **Motion.** A soft highlight sweeps across each block. Under `prefers-reduced-motion` the blocks stay still.
- **Tokens.** Blocks use `--track` on `--bg` or `--surface`. The sweep highlight mixes `--surface` at 60 percent. Card corners use `--r-md` and `--r-sm`, spacing uses `--space-*`, and the sweep uses the new `--motion-sweep`.

### Empty: `EmptyState`

- **Shape.** One heading, one line of body and one button. The approved `EmptyStateArt` van shows on the `full` size only. The `compact` size is a card with a neutral left edge and no art.
- **Props.** `size: 'full' | 'compact' | 'inline'`, `heading`, `body?`, `action?: { label, disabled?, to | onClick }`, `headingLevel?: 'h1' | 'h2'` (default `h2`) and `headingRef?`. A page-level notice, such as the 404 page, passes `h1` and a `headingRef` so heading focus on navigation still works. The 410 notice passes no `action` when the viewer cannot restore. The `inline` size drops the art and the button, and covers filtered-list empties (E2, E4, E5).
- **Tokens.** Heading `--primary-text`. Body `--secondary-text`. Primary button `--action` on `--on-action`. Compact button `--action-soft` on `--on-action-soft`. `EmptyStateArt` draws its own shadow with `--ground-shadow`, and keeps the owner's own colours, as the palette decision says.
- **Motion.** The van hops on the full size only. It stays still under `prefers-reduced-motion`.
- **Replaces.** The empty half of `SavedParksNotice`, the `.empty` blocks in `TripList.tsx`, and the `.message` paragraphs in `ParksList.tsx`.

### Error: `ErrorNotice`

- **Shape.** Card with a title that says what happened, a body that says what to do, and `Try again`. A left edge marks the kind.
- **Props.** `subject`, `error`, `onRetry`. A pure helper, `loadFailureKind(error, online)`, returns `offline`, `server` or `unknown`. It reuses `isNetworkError` and `isServerError` from `client/src/lib/`.
- **Raw errors.** `error.message` never renders.
- **Tokens.** Surface `--surface`. Server and unknown kinds: edge `--alert`, title `--alert-text`. Offline kind: edge `--line`, title `--primary-text`, because nothing is broken. Body `--secondary-text`. Button `--selected-bg` on `--on-selected`.
- **Inline size.** A pill strip for save and delete failures, using `--alert-soft` with `--alert-text`.
- **Replaces.** The error half of `SavedParksNotice`, and the `role='alert'` blocks in `ParksList.tsx` and `ParksMapView.tsx`. The trip 404 and 410 notices are not errors: they use the compact `EmptyState`, which has the same card with a neutral edge.

### Offline: `OfflineNotice`

- **Shape.** One pill row with the cloud-off icon and one sentence. It shows in one place per screen.
- **Rule.** `AuthGate` owns it. `TripList` and `Itinerary` render the same component rather than their own copy. `AuthGate` keeps the existing rule that `/trips` shows its own note.
- **Tokens.** `--surface`, `--muted-text` (6.12:1 on `--surface` in light mode, from the design doc's contrast table), `--r-sm`, `IconCloudOff`.
- **Server down** uses the same shell with the C2 sentence.

## Build plan, after approval

The empty-state art PR has merged, so `EmptyStateArt` exists. Each PR has one core change, at most three tests, and a plan committed to `docs/plans/` first.

1. **`ErrorNotice` and `OfflineNotice`.** The failure-kind helper, the error and banner strings (R1 to R12, C1 to C3, S1) and the fix for the contradicting banners. Tests: kind selection, no raw message rendered, one banner per screen.
2. **`LoadingSkeleton`.** L1 to L8 and the `--motion-sweep` token. Tests: each site renders a labelled status, and the skeleton height matches the card height constant.
3. **`EmptyState`, the 404 page and the 404 and 410 trip notices.** E1 to E9, N1 to N4, with before and after screenshots at 390 and 1280 px.
4. **Small copy pass.** K1 to K5 and any rows the owner edits.

Each commit runs `npx vite build`, then lint, test and typecheck.

## Not in scope

- Translating the strings. The app is English only.
- A manual light and dark toggle. It stays parked, as the design doc says.
- New cat art beyond the approved `EmptyStateArt`.

TL;DR: seven voice rules, 42 string sites, four state components (`LoadingSkeleton`, `EmptyState`, `ErrorNotice`, `OfflineNotice`) on role tokens, built in four PRs after you approve.
