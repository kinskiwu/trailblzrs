# Trip-first navigation (#357)

`docs/decisions/2026-12-17-trip-first-navigation.md` records what the owner decided. This plan splits the work into five PRs. Each step gets its own issue and its own developer session.

## Rules for every step

- Run the `spec-check` skill on the step before opening its issue.
- Work test first through the seams in `CLAUDE.md`: `ApiProvider` stubs, a fresh `QueryClient`, constructor injection on the server.
- Capture before and after screenshots at 390 and 1280 px, in light and dark.
- Keep the account menu in the page header. Rebase on it if its PR merged first.
- Delete code, tests and docs that a step makes unused, as `CLAUDE.md` says for removed features.
- Done means lint, client and server tests and both typechecks pass, and the draft PR's checks are green.

## Order

| Wave | Steps | Why together |
|---|---|---|
| 1 | 1 and 2 | They touch different files. |
| 2 | 3 | It needs step 2's tray, and it shares `client/src/pages/Explore.tsx` with step 5. |
| 3 | 4 and 5 | Step 4 needs step 1's sections and step 3's Edit button. Their files differ. |

## Step 1: short park sheet, and Back closes sheets

- The park sheet pins "Save" and "Add to trip" in a footer.
- "In the park" groups places by type, each a closed row with a count, such as "Restrooms (24)".
- "Camp here" shows one compact row per campground and the first three, then "Show all".
- Every sheet has a grabber and stops at about 90% of the screen height.
- Back closes an open sheet. The list opens a park with the same `park=<id>` param the map uses.
- Files: `client/src/components/ParkDetail.tsx`, `InThePark.tsx`, `Sheet.tsx`, `ParksList.tsx`, `ParksMap.tsx`, `client/src/hooks/useExploreView.ts`.
- Done when: a five-park trip's Acadia section and the park sheet are each under half their current height. Back with a sheet open leaves the user on the same page.

## Step 2: Explore, Saved and Trips tabs

- The tabs become Explore, Saved and Trips. The tab bar stays visible on every signed-in page.
- `/trips/:tripId` highlights Trips.
- Saved is a new page that lists favourites, using `client/src/queries/favorites.ts`. The Saved filter chip on Explore goes.
- The tray shrinks to one row above the tab bar: the park count and a "Create trip" button. Until step 3 lands, the button opens `/plan`.
- Files: `client/src/components/TabBar.tsx`, `TripTray.tsx`, `ActionControls.tsx`, `client/src/lib/activeTab.ts`, `client/src/App.tsx`, a new `client/src/pages/Saved.tsx`.
- Done when: the tab bar shows on Explore with picks, on `/plan` and on a trip. Saved lists the user's favourites.

## Step 3: one "Create trip" page

- The plus button adds a park at once, with no date sheet.
- "Create trip" saves a trip on the server and opens its page. "New trip" on Trips does the same with no parks.
- The page holds the parks in order, "Leave on" within the 7-day window, the start point, and a one-line car and gas summary. The summary opens the car fields.
- The car and gas line starts from the saved car (`client/src/queries/vehicles.ts`) and the current gas price.
- The page saves each change. The route reloads when parks, order, start point or date change, after the user stops changing them. Car and gas changes reuse the last route.
- "Done" opens the trip. "Edit" on a trip opens this page.
- The server accepts a trip with no route and no dates: `server/src/models/tripModel.ts`, `server/src/services/requestValidation.ts`, `tripsService.ts`, `server/src/controllers/tripsController.ts`.
- The Plan page, `/plan`, "Plan my route", "Use this plan", the "Replace your picks?" sheet and Explore's edit mode go. `tripDraftReducer` keeps only what the picks need. Update its description in `CLAUDE.md` to match.
- Look for a maintained debounce package before writing one, and say in the PR what you checked.
- Done when: a user goes from the first plus to a saved trip with a route without leaving the trip page. A reload on the trip page loses nothing. One route-changing edit makes at most one Routes call.

## Step 4: one day at a time

- A trip shows one day per screen, with a sticky day strip and previous and next buttons. The day lives in the URL, as `?day=2`.
- A trip in progress opens on today. Others open on day 1. A "Whole trip" chip shows the full route map.
- Each stop opens "In the park" and "Camp here" as sheets, using step 1's sections.
- One "Share" button sits in the header. The second share control goes.
- Trips pins a trip in progress at the top as "Today".
- Files: `client/src/pages/Itinerary.tsx`, `client/src/components/ItineraryTimeline.tsx`, `TripCard.tsx`, `client/src/pages/TripList.tsx`.
- Done when: each day of the five-park trip fits in about two screens, and opening a trip makes no more Routes calls than today.

## Step 5: compact Explore list

- Parks show as rows about 96 px tall, so about six fit on a phone screen.
- The pager shows a total, as "Page 1 of 20". Sort moves beside the filter chips.
- A floating "Map" button replaces `client/src/components/ParksViewToggle.tsx`. The list stays the default, so Explore loads no map until the user taps it.
- Files: `client/src/components/ParksList.tsx`, `Pagination.tsx`, `ParksMapView.tsx`, `ActionControls.tsx`, `client/src/pages/Explore.tsx`.
- Done when: the first phone screen shows at least five parks, and Explore makes no Google Maps load until "Map" is tapped.

## Open questions for the owner

- Step 5: keep the "Featured" photo card above the rows, or drop it for density?
