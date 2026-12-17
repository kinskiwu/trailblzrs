# Trailblzrs performance benchmark, December 2026

The baseline is `origin/main` at `0fede0b`. "After the fixes" re-measures `origin/main` at `f064915`. The harness lives outside the repo.

## Status

Owner decisions of 2026-12-16 on the ranked improvements below. Done items are measured in "After the fixes".

| Rank | Improvement                                                         | Status                                    |
| ---- | ------------------------------------------------------------------- | ----------------------------------------- |
| 1    | Compress text responses                                             | Done, PR #302                             |
| 2    | Carry the vehicle label in the trip list                            | Done, PR #299                             |
| 3    | Lazy-load the calendar export                                       | Done, PR #294                             |
| 3    | Route splitting                                                     | Deferred: revisit after the primary fixes |
| 4    | Immutable caching for hashed assets                                 | Done, PR #302                             |
| 5    | Itinerary fan-out and layout shift                                  | Deferred: revisit after the primary fixes |
| 6    | Maps provider placement                                             | Deferred: revisit after the primary fixes |
| 7    | Size the My trips photos                                            | Done, PR #305                             |
| 8    | Slimmer park payloads                                               | Deferred: revisit after the primary fixes |
| 9    | Marker memoization                                                  | Deferred: revisit after the primary fixes |
| 10   | Trip list `staleTime` and the `?ids=` cap                           | Deferred: revisit after the primary fixes |
| n/a  | Virtualisation, Mongo indexes, replacing `axios`, React render work | Parked                                    |

## Summary

At the baseline, the app was fast on the client's own work and slow on delivery. React rendering, memory and the Mongo queries are not bottlenecks. Bytes and requests are.

- At the baseline, the Express server sent no compression. The 570 KB main bundle crosses the wire as 570 KB instead of 182 KB.
- Gzip alone lifts the mobile Lighthouse score on Explore from 78 to 88 and cuts LCP from 5.5 s to 3.9 s.
- The Trips page makes one full trip request per card, only to read the vehicle label.
- The main bundle holds code only the Itinerary page needs. It is 5 KB gzip over its budget.
- An itinerary with 12 parks sends 24 parallel requests.

TL;DR: compress responses, stop the per-card trip fetch, split the bundle, then trim the itinerary fan-out.

## After the fixes

Re-measured on `origin/main` at `f064915`, after PRs #294, #299, #302 and #305, and the loading skeletons and empty states of #303 and #307. The baseline was re-run the same session on `0fede0b`, so each pair shares conditions.

### Conditions

| Item         | Detail                                                                                                                                                                            |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Machine      | Load average 2 to 6 during the runs, from one unrelated test job. The first benchmark ran at 21 to 38.                                                                            |
| Photos       | Real `www.nps.gov` photos, 20 distinct files, with the `?width=` the app requests. At `width=1000` they weigh 152 to 278 KiB. The first benchmark used one 123 KB local stand-in. |
| Data         | The same synthetic 474-park catalog, 30 trips and 25 favorites. Trips list at its default of 20.                                                                                  |
| Lighthouse   | The same version, pages and profiles. 3 runs per page, median reported.                                                                                                           |
| Servers      | Baseline and after, each on its own build, one at a time on one port.                                                                                                             |
| Not repeated | The autocannon load tests, because the server logic did not change apart from compression. The render counts and the memory runs.                                                 |

### Mobile

Moto G Power profile, slow 4G, 4x CPU slowdown. TBT was 0 to 3 ms on every page both before and after.

| Page      | Score     | LCP ms         | FCP ms         | Transfer KiB   | Requests | API calls |
| --------- | --------- | -------------- | -------------- | -------------- | -------- | --------- |
| Explore   | 84 to 89  | 4,597 to 3,821 | 1,051 to 753   | 1,409 to 527   | 19 to 19 | 3 to 3    |
| Plan      | 73 to 96  | 4,826 to 2,578 | 4,076 to 1,828 | 662 to 221     | 15 to 15 | 3 to 3    |
| My trips  | 78 to 92  | 5,605 to 3,343 | 1,053 to 753   | 2,528 to 1,354 | 42 to 33 | 22 to 12  |
| Itinerary | 80 to 100 | 5,409 to 753   | 1,053 to 753   | 698 to 253     | 39 to 39 | 27 to 27  |

CLS was 0 on every mobile page. On Itinerary, the LCP element at both commits is a text line of the map placeholder ("Map and drive times need a connection"), so its time is a text paint, not a photo. On Explore and My trips it is a photo.

### Desktop

| Page      | Score     | LCP ms         | Transfer KiB | CLS            | Requests |
| --------- | --------- | -------------- | ------------ | -------------- | -------- |
| Explore   | 98 to 99  | 1,158 to 1,003 | 1,623 to 741 | 0 to 0         | 19 to 19 |
| Plan      | 99 to 100 | 928 to 569     | 662 to 221   | 0.012 to 0.009 | 15 to 15 |
| My trips  | 96 to 100 | 1,426 to 712   | 2,528 to 760 | 0 to 0         | 42 to 33 |
| Itinerary | 91 to 93  | 1,092 to 203   | 709 to 253   | 0.168 to 0.168 | 39 to 39 |

### Per ranked item

| Rank | Change                                | Before                                                                                               | After                                                                                                                                                   |
| ---- | ------------------------------------- | ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | Compression (#302)                    | Scripts 564 KiB on the wire for Explore on mobile                                                    | 165 KiB. Pins 55.5 KB to 14.9 KB. Explore transfer 1,409 to 527 KiB, Plan 662 to 221, Itinerary 698 to 253.                                             |
| 2    | Trip summary carries the label (#299) | Trips page: 22 API calls, 20 of them full trip requests                                              | 12 API calls: the session, the list, and 10 prefetch requests that the service worker answers. No card requests a trip.                                 |
| 3    | Lazy export (#294)                    | Main JS 184.75 kB gzip, 569.8 KB raw. Precache 693.13 KiB.                                           | Main JS 165.74 kB gzip, 506.4 KB raw. Precache 635.15 KiB. The export chunk is 69.5 KB raw, 21.2 kB gzip, and is not in the precache.                   |
| 4    | Immutable caching (#302)              | Every static file `max-age=0`. A second visit asks the server about all 12 same-origin static files. | Hashed files are `immutable`, one year. A second visit asks about 5 and reads 7 from cache. Wire bytes for the static files fall from 2.9 KB to 1.1 KB. |
| 7    | My trips photos (#305)                | 9 photos at `width=1000`, about 200 KiB each                                                         | 10 photos at `width=720` on mobile, about 113 KiB each, and at `width=480` on desktop, about 54 KiB each.                                               |

The Explore photos also fell, from 737 to 304 KiB on mobile. That comes from the earlier photo-budget work, not from the five fixes above.

### Budgets

| Measure                         | Value now                                            | Budget                               | Headroom |
| ------------------------------- | ---------------------------------------------------- | ------------------------------------ | -------- |
| Precache (Workbox)              | 635.15 KiB                                           | 700 KiB                              | 64.9 KiB |
| Main JS gzip                    | 165.74 kB                                            | 179.7 kB                             | 14.0 kB  |
| CSS gzip                        | about 11.8 kB: 10.40 kB main plus 1.4 kB route files | 22 kB                                | 10.2 kB  |
| Precached fonts                 | 36.0 KB, three Latin weights                         | 37 KB                                | 1.0 KB   |
| First-viewport images at 390 px | not measured                                         | 500 KB, owner decision of 2026-12-15 | unknown  |

### Server checks

| Check                        | Result                                                                                      |
| ---------------------------- | ------------------------------------------------------------------------------------------- |
| Compression                  | JSON, JS, CSS and HTML are compressed when asked. PNG and WOFF2 files are not.              |
| `Vary`                       | `Accept-Encoding` is set on compressible responses, including the identity ones.            |
| Range request on the main JS | `206` with `Content-Range: bytes 0-99/506428`. The body is uncompressed bytes, 100 of them. |
| Hashed assets                | `public, max-age=31536000, immutable`, including the fonts and the export chunk.            |
| `index.html`, `sw.js`        | `public, max-age=0`.                                                                        |
| Missing asset                | `404`, not `index.html`.                                                                    |
| Brotli                       | Served when asked, at 164,465 bytes for the main JS against 163,721 for gzip. No gain.      |

An offline brotli pass over the built files would give 139,895 bytes for the main JS, about 14% under gzip. No ranked item covers it.

### What changed in the deferred items

- **Rank 3, route splitting.** Main JS is now 14.0 kB gzip under its budget, so the pressure to split routes is lower. The main chunk is still 506 KB raw.
- **Rank 5, itinerary fan-out and layout shift.** Unchanged. Itinerary still makes 27 API calls, and desktop CLS is still 0.168.
- **Rank 8, slimmer park payloads.** A parks page is 1.9 KB on the wire with compression, so the saving is under 1 KB per page.
- **Ranks 6, 9 and 10.** Unchanged. They could not be re-measured, or they sit below the noise.

## Method and conditions

| Item              | Detail                                                                                                                                                                                 |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Build             | `npx vite build` in `client/`, served by the real Express app with `client/dist`                                                                                                       |
| Server            | Real `buildRouters` and `createApp` over MongoMemoryServer. NPS, NWS and Google calls are stubbed with the repo's test fixtures, at zero latency. Auth is stubbed as signed in.        |
| Data              | Synthetic 474-park catalog shaped like the NPS payload, loaded through `ParksCatalog.sync`. Enrichment fields are filled. 30 trips of 4 days and 3 parks each, 25 favorites.           |
| Lighthouse 13.8.0 | Performance category, 3 runs per page, median reported. Mobile is the default Moto G Power profile with slow 4G and 4x CPU slowdown. Desktop uses `--preset=desktop`. Headless Chrome. |
| Load tests        | `npx autocannon`, 10 connections, 8 s per endpoint                                                                                                                                     |
| Render counts     | Production build is minified, so React commits were counted with an injected DevTools hook against a Vite dev server. Timings and memory come from the production build over CDP.      |
| Maps              | Not measured. No browser key was available.                                                                                                                                            |

Conditions that limit the numbers:

- The machine ran at a load average of 21 to 38 from other sessions. Absolute times are inflated. Comparisons within one table are fair.
- A first autocannon pass was visibly distorted by that load. Its trip-detail row showed 250 req/s against 2,526 req/s on the second pass. The tables use the second pass.
- Every park photo is one local 123 KB JPEG, because `nps.gov` was not reachable from fixtures. LCP is image-driven, so absolute LCP is indicative only. Real NPS file sizes were not measured.
- Chrome's INP needs real input in the field. TBT stands in for it.

## 1. Client load

### Mobile, as the server sends it today

| Page                   | Score | FCP ms | LCP ms | Speed Index ms | TBT ms | CLS | Transfer KiB | Requests |
| ---------------------- | ----- | ------ | ------ | -------------- | ------ | --- | ------------ | -------- |
| Explore `/`            | 78    | 1,053  | 5,479  | 3,771          | 0      | 0   | 1,413        | 21       |
| Plan `/plan`           | 82    | 1,052  | 4,833  | 2,060          | 0      | 0   | 662          | 15       |
| My trips `/trips`      | 67    | 1,056  | 10,811 | 7,910          | 0      | 0   | 3,186        | 53       |
| Itinerary `/trips/:id` | 80    | 1,053  | 5,412  | 2,183          | 9      | 0   | 709          | 39       |

### Mobile, with gzip applied by a proxy in front

| Page      | Score | FCP ms | LCP ms | Speed Index ms | TBT ms | CLS | Transfer KiB |
| --------- | ----- | ------ | ------ | -------------- | ------ | --- | ------------ |
| Explore   | 88    | 757    | 3,919  | 2,737          | 0      | 0   | 981          |
| Plan      | 95    | 1,981  | 2,728  | 1,981          | 0      | 0   | 237          |
| My trips  | 82    | 768    | 4,754  | 3,261          | 0      | 0   | 2,709        |
| Itinerary | 95    | 756    | 2,865  | 1,268          | 5      | 0   | 268          |

The Plan FCP of 1,981 ms is the one result that went up. It is unexplained and probably noise from load.

### Desktop

| Page      | Variant | Score | FCP ms | LCP ms | Speed Index ms | CLS   | Transfer KiB |
| --------- | ------- | ----- | ------ | ------ | -------------- | ----- | ------------ |
| Explore   | today   | 98    | 283    | 1,024  | 854            | 0     | 1,413        |
| Explore   | gzip    | 100   | 207    | 795    | 655            | 0     | 981          |
| Plan      | today   | 99    | 777    | 937    | 777            | 0.012 | 662          |
| Plan      | gzip    | 100   | 449    | 569    | 449            | 0.012 | 237          |
| My trips  | today   | 89    | 285    | 1,889  | 1,696          | 0     | 3,186        |
| My trips  | gzip    | 95    | 207    | 1,516  | 1,069          | 0     | 2,709        |
| Itinerary | today   | 91    | 283    | 1,091  | 512            | 0.168 | 709          |
| Itinerary | gzip    | 92    | 210    | 632    | 502            | 0.176 | 268          |

### Main thread

| Page      | Scripting ms (mobile, 4x CPU) | Script parse/compile ms | Long tasks (over 50 ms) | Longest task ms |
| --------- | ----------------------------- | ----------------------- | ----------------------- | --------------- |
| Explore   | 103                           | 3                       | 0                       | 0               |
| Plan      | 99                            | 3                       | 0                       | 0               |
| My trips  | 196                           | 3                       | 0                       | 0               |
| Itinerary | 232                           | 3                       | 1                       | 59              |

JS parse and execution is cheap. Even at 4x slowdown, no page shows more than 232 ms of scripting. Delivery, not execution, dominates.

### Findings

- Park detail is a sheet inside Explore, not a URL, so Lighthouse cannot load it cold. Opening it adds one facilities request of 1.7 KB.
- The Trips page moves 3,186 KiB. Images are 2,462 KiB of it, from 20 photo cards.
- The itinerary layout shift of 0.17 on desktop sits in a day section that grows by 663 px. The late arrival of facilities and alert blocks is the likely cause. It was not isolated.

## 2. Bundle

Build output, in bytes. Gzip is level 9; Vite's own reporter prints 184.75 kB for the main chunk.

| File                           | Raw     | Gzip    | Brotli  |
| ------------------------------ | ------- | ------- | ------- |
| `index-*.js` (main)            | 569,810 | 182,237 | 155,475 |
| `index-*.css`                  | 53,063  | 9,341   | 8,348   |
| `MapMarker-*.js`               | 22,972  | 7,509   | 6,638   |
| `ParksMap-*.js`                | 14,018  | 5,778   | 5,288   |
| `workbox-window.prod.es5-*.js` | 5,653   | 2,214   | 1,950   |
| `TripMap-*.js`                 | 2,118   | 1,133   | 1,052   |
| `rolldown-runtime-*.js`        | 1,053   | 580     | 518     |

### What fills the main chunk

Measured from a sourcemap build, by source package.

| Source                      | KiB raw  | Share |
| --------------------------- | -------- | ----- |
| `react-dom`                 | 201.8    | 36%   |
| App code (`client/src`)     | 96.7     | 17%   |
| `axios`                     | 57.0     | 10%   |
| `react-router`              | 38.2     | 7%    |
| `yup`                       | 37.1     | 7%    |
| `@tanstack/query-core`      | 34.9     | 6%    |
| `@vis.gl/react-google-maps` | 23.4     | 4%    |
| `ics`                       | 20.4     | 4%    |
| Everything else             | about 58 | 10%   |

`yup` arrives only as a dependency of `ics`. Only `client/src/lib/exportTrip.ts` imports `ics`, and only the Itinerary page's `ExportMenu` uses it. Together they are about 58 KiB of the main chunk.

### Code splitting

- Lazy today: `ParksMap`, `TripMap` and their shared `MapMarker` chunk.
- Eager today: Explore, Plan, My trips, Itinerary and Not found, all imported at the top of `client/src/App.tsx`.
- Explore is the landing page. Itinerary, Plan and My trips are candidates to lazy load.
- `GoogleMapsProvider` wraps the whole app in `client/src/main.tsx`. When the key is set, `APIProvider` begins loading the Maps script on mount, on every page. This is read from the library source and could not be run.

### Precache

| Measure                                     | Value                                                                                      | Budget              | Status                                                                                                                                       |
| ------------------------------------------- | ------------------------------------------------------------------------------------------ | ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Workbox total, 23 entries                   | 693.13 KiB                                                                                 | 700 KiB             | Passes, 6.9 KiB headroom                                                                                                                     |
| Sum of all files in `sw.js`, icons included | 734.6 KiB                                                                                  | not set             | The 41 KiB of icons sit outside the printed figure                                                                                           |
| Main JS gzip                                | 184.75 kB                                                                                  | 179.7 kB, no growth | Over by 5.05 kB                                                                                                                              |
| CSS gzip                                    | 10.8 kB: 9.45 kB main CSS plus 1.39 kB in the `ParksMap`, `TripMap` and `MapMarker` chunks | 22 kB               | Passes. The figures come from the Vite build report at `0fede0b`. The design doc's 19.8 kB baseline does not reproduce from the built files. |
| 390 px first-viewport images                | not measurable here                                                                        | 400 KB              | PR #279 targets this                                                                                                                         |

Precached files, largest first: main JS 569,810; CSS 53,063; `MapMarker` 22,972; `ParksMap` 14,018; three Latin font weights 36 KB together; icons 42 KB; the rest under 6 KB each. Fonts for other scripts are built but not precached.

## 3. Runtime

### React renders

Counted per commit, on a 390 px viewport, production data. A "render" is one function component that did work.

| Action                            | Commits | Component renders | Main-thread task, 4x CPU |
| --------------------------------- | ------- | ----------------- | ------------------------ |
| Initial load to idle              | 5       | 114               | n/a                      |
| Scroll the list 8 times           | 0       | 0                 | 2 ms                     |
| Toggle a filter chip              | 2       | 95                | 12 to 15 ms              |
| Next page                         | 2       | 95                | 12 ms                    |
| Add a park (opens the date sheet) | 3       | 151               | n/a                      |
| Open the map view                 | 5       | 91                | 16 ms                    |

Each filter or page change commits twice, because `keepPreviousData` shows the old list and then the new one. All six cards re-render both times. At 4x CPU slowdown, script time per interaction stays under 12 ms. No hot path needs memoization today.

### Virtualisation

Explore pages the list at 6 parks per page. The DOM holds about 218 nodes and 6 cards. Virtualisation would add code and no gain.

### Memory

| Run   | Duration         | Start  | End    | Pattern                         |
| ----- | ---------------- | ------ | ------ | ------------------------------- |
| Short | 83 s, 12 cycles  | 2.8 MB | 5.0 MB | Flat after cycle 1              |
| Long  | 220 s, 32 cycles | 2.8 MB | 5.2 MB | Plateau from cycle 17 at 5.1 MB |

Each cycle toggled a filter, paged twice, opened and cancelled the date sheet, and visited Trips, an itinerary, Plan and Explore. DOM nodes stayed at 248 and event listeners at 371 after the first cycle. There is no leak in this path. The heap was measured after forced garbage collection.

### Maps, by code reading

The maps could not run, so these are static findings.

| Path          | Finding                                                                                                                                                                                                                                                                                |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Marker count  | `ParksMap` receives every pin in the catalog (474 here) and clusters them with Supercluster. At full zoom-out about 18 items render; at zoom 7, about 436.                                                                                                                             |
| Re-creation   | `clusterPins` builds a new Supercluster index on every render of `ParksMap`. A render follows every zoom step, marker click, detail toggle and selection change. The cost is 0.75 ms per render in Node for 474 pins, so it is small.                                                  |
| Markers       | `MapMarker` is not memoized. Each render gives every marker a new `onClick` closure and new children, so all markers re-render.                                                                                                                                                        |
| Selected data | `useParksByIds` sends every selected park id in one request and the query key changes with each selection.                                                                                                                                                                             |
| Billing       | Google bills a map load, not the script load. Panning, zooming and markers add no map loads. Source: [Maps JavaScript API usage and billing](https://developers.google.com/maps/documentation/javascript/usage-and-billing). Moving the loader later therefore saves bytes, not money. |

## 4. Network and data

### API calls per page

Counted from the mobile Lighthouse run. "Cache" means the TanStack Query `staleTime` and whether the service worker keeps the response.

| Page                | Calls | Detail                                                                              |
| ------------------- | ----- | ----------------------------------------------------------------------------------- |
| Explore             | 3     | `get-session`, `me/favorites`, `parks` page (9.3 KB raw)                            |
| Plan                | 3     | `get-session`, `vehicles/:id`, `fuel-prices`                                        |
| My trips            | 22    | `get-session`, trip list (4.1 KB), then 20 full trip detail requests of 5.9 KB each |
| Itinerary, 12 parks | 27    | `get-session`, the trip, 12 facilities, 12 alerts, and the route                    |

| Query                                     | `staleTime` | Service worker                   |
| ----------------------------------------- | ----------- | -------------------------------- |
| Parks page, pins, filters, by ids, alerts | 5 min       | Not cached                       |
| Park facilities                           | 24 h        | NetworkFirst, 50 entries         |
| Trip detail                               | 5 min       | NetworkFirst, 50 entries         |
| Trip list                                 | 0           | NetworkFirst for trip requests   |
| Favorites, forecast                       | 5 min, 1 h  | Not cached                       |
| NPS images                                | n/a         | CacheFirst, 200 entries, 30 days |

No query sets `gcTime`, so the 5-minute default applies.

### Duplicate and waterfall requests

- **Trips page.** Every card calls `useTrip` for the vehicle label. Ten fetch in parallel. The other ten come from `usePrefetchTrips`, one after another, about 450 ms later. Twenty requests cover data the list could carry in one field.
- **Itinerary.** Each park fires its own alerts and facilities request at once. The server then asks NPS for each uncached park's alerts, so one page view can start 12 outbound NPS calls.
- **Session.** `get-session` runs before everything else but takes under 2 ms locally.
- No duplicated URL appeared on any page.

### Catalog payload

The client never loads the whole catalog as park objects. It pages 6 at a time and fetches pins separately.

| Response         | Raw    | Gzip   | Brotli |
| ---------------- | ------ | ------ | ------ |
| Parks page (6)   | 9,249  | 1,857  | 1,457  |
| Parks by ids (8) | 11,718 | 2,022  | 1,599  |
| Pins (474)       | 55,541 | 14,868 | 11,676 |
| Filter options   | 5,690  | 1,548  | 1,229  |
| Trip list        | 3,929  | 377    | 285    |
| Trip detail      | 5,751  | 767    | 625    |
| Facilities       | 1,701  | 773    | 661    |

Fields in the parks page that the client's `Park` type does not declare account for about 31% of its bytes: `enrichedAt`, `createdAt`, `updatedAt`, `_id`, `__v`, `entranceFees`, `entranceFeeMin`, `designation`, `designationGroup`, `camping`, `pets`, `winter`. `description` is another 21%, and only `ParkDetail` renders it, on demand.

Pagination is in place. Filter facets arrive in one `$facet` aggregate, fetched when the filter sheet opens.

## 5. Server

Ten connections, 8 s each, second pass. Latency in milliseconds. p97.5 stands in for p95, which autocannon does not print.

| Endpoint                             | req/s  | p50 | p90 | p97.5 | p99 |
| ------------------------------------ | ------ | --- | --- | ----- | --- |
| `GET /api/parks` by name             | 6,444  | 1   | 2   | 2     | 2   |
| `GET /api/parks` by activities       | 4,667  | 2   | 2   | 3     | 3   |
| `GET /api/parks?q=`                  | 5,296  | 1   | 2   | 2     | 3   |
| `GET /api/parks` with 3 filters      | 7,545  | 1   | 1   | 2     | 2   |
| `GET /api/parks?ids=` (8)            | 3,833  | 2   | 3   | 3     | 3   |
| `GET /api/parks/pins`                | 1,823  | 5   | 6   | 7     | 8   |
| `GET /api/parks/filters`             | 1,125  | 6   | 14  | 32    | 51  |
| `GET /api/parks/:id/facilities`      | 2,912  | 2   | 5   | 9     | 11  |
| `GET /api/parks/:id/alerts` (cached) | 24,456 | 0   | 0   | 1     | 2   |
| `GET /api/me/favorites`              | 15,667 | 0   | 0   | 1     | 1   |
| `GET /api/trips`                     | 3,276  | 2   | 5   | 8     | 11  |
| `GET /api/trips/:id`                 | 2,526  | 3   | 6   | 9     | 11  |

No endpoint errored. The server is not a bottleneck at this scale. `filters` is the slowest and the only one with a long tail, because it runs nine facets in one aggregate.

Not load-tested: `POST /api/plan`, trip routes and geocoding. Each calls billed Google endpoints.

### Query plans

`explain('executionStats')` on the seeded data.

| Query                               | Plan                                          | Keys / docs examined |
| ----------------------------------- | --------------------------------------------- | -------------------- |
| Parks page, any filter              | COLLSCAN then SORT                            | 0 / 474              |
| Parks sorted by activity count      | COLLSCAN, `$addFields`, `$sort`               | 0 / 474              |
| Pins                                | COLLSCAN, SORT, projection                    | 0 / 474              |
| Filter options (`$facet`, 9 facets) | COLLSCAN                                      | 0 / 474              |
| Parks by ids, alerts lookup         | IXSCAN on `parkId_1`                          | 16 / 8               |
| Facilities, campgrounds             | IXSCAN on `parkId_1`                          | by key               |
| Favorites                           | IXSCAN on `userId_1_parkId_1`, in-memory sort | 25 / 25              |
| Trip list                           | IXSCAN on `ownerId_1`, in-memory sort         | 30 / 30              |
| Trip by id                          | IXSCAN on `tripId_1`                          | 1 / 1                |

The catalog scans are intended. The collection holds 474 documents at 711 KB, and every query ran in under 1 ms. Indexing `name`, `designationGroup` or `states` would add write cost for no measurable gain until the catalog grows by about 100 times.

### Query patterns

- `ParksService.getParksByIds` returns hydrated Mongoose documents with every field. A hydrated read costs 0.30 ms against 0.15 ms lean and 0.125 ms lean with the client's fields only. `TripsService.getTripById` shows the same split: 0.254 ms hydrated against 0.109 ms lean. These are in-process timings per call, in milliseconds.
- `getParks` and `getPins` already use `lean`, and `getPins` uses a projection.
- `?ids=` has no cap on the number of ids. Trips cap at 30 parks and the list at 100.
- No N+1 exists inside the server. The N+1 is the client's per-card trip fetch.
- The trip list's `deletedAt: null` filter uses the `ownerId_1` index, then filters. Fine at 20 rows per page.

### Headers

| Resource             | Compression | `Cache-Control`     | Other                                         |
| -------------------- | ----------- | ------------------- | --------------------------------------------- |
| `/api/*` JSON        | None        | None                | Weak `ETag`, `X-Powered-By: Express`          |
| `/` and `index.html` | None        | `public, max-age=0` | Weak `ETag`                                   |
| Hashed `/assets/*`   | None        | `public, max-age=0` | Weak `ETag`; the hash would allow `immutable` |

`app.ts` has no compression middleware, and `express.static` runs without `maxAge`. The README states the app has not been deployed, so a host or CDN in front may compress. That is unknown.

## 6. What could not be measured

- Google Maps rendering, marker costs, the Maps script's size and load, and its effect on LCP. No browser key.
- Billed server paths: planning, route building and geocoding.
- Real `nps.gov` image sizes and their effect on LCP and transfer.
- Real upstream latency of NPS and NWS. Stubs answered instantly.
- A deployed host's own compression and caching.
- Repeat visits, the service worker on a warm cache, and offline behaviour.
- iOS Safari and real devices.
- Field INP.

## Ranked improvements

Ranked by gain per unit of effort. None adds a billed Google call or touches the storage rules. Item 1 may add a server dependency (`compression`), which the owner should approve; the benchmark itself added none.

| Rank | Improvement                                                                                       | Expected gain and evidence                                                                                                                                                                                                              | Effort | Risk                                                                                                                                                                                                      | Files                                                                                                                                                                                          |
| ---- | ------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | Compress text responses                                                                           | Main bundle 570 to 182 KB on the wire. Gzip proxy test: mobile Explore LCP 5.5 s to 3.9 s, score 78 to 88. Plan LCP 4.8 s to 2.7 s, score 82 to 95. Itinerary 709 to 268 KiB. Pins 55.5 to 14.9 KB.                                     | S      | Low. Skip if the host already compresses. Check this first.                                                                                                                                               | `server/src/app.ts`, `server/package.json` (the standard `compression` middleware, or brotli at the host)                                                                                      |
| 2    | Carry the vehicle label in the trip list and drop the per-card fetch                              | Trips page loses 20 requests and about 118 KB raw. Removes a 10-way parallel burst and a 10-step sequential prefetch.                                                                                                                   | S to M | Offline reading relies on the prefetch warming the service worker, so keep prefetch for the first 10 and drop only `useTrip` in `TripCard`.                                                               | `server/src/services/tripsService.ts` (summary fields), `client/src/types.ts`, `client/src/components/TripCard.tsx`, `client/src/pages/TripList.tsx`, `client/src/queries/trips.ts`            |
| 3    | Lazy-load the export code and the secondary routes                                                | `ics` plus `yup` is about 58 KiB raw, an estimated 18 to 20 KB gzip, and returns main JS under its 179.7 KB budget. Itinerary, Plan and My trips code is a further part of the 96.7 KiB of app code.                                    | S to M | Low. The export chunk stays out of the precache and is runtime-cached (PR #294). Route chunks would join the precache, which has 6.9 KiB of headroom, so re-check the 700 KiB budget after a route split. | `client/src/App.tsx`, `client/src/components/ExportMenu.tsx`, `client/src/lib/exportTrip.ts`                                                                                                   |
| 4    | Serve hashed assets with `maxAge: '1y', immutable`, and keep `index.html` and `sw.js` revalidated | Removes revalidation round trips for 23 precached files on non-service-worker visits and on update checks. Not measured on a repeat visit; the evidence is the headers.                                                                 | S      | Low if `index.html` and `sw.js` stay uncached. Depends on the deployment.                                                                                                                                 | `server/src/app.ts`                                                                                                                                                                            |
| 5    | Stop the itinerary fan-out and the layout shift                                                   | 24 parallel requests for 12 parks become 1 to 2. Each uncached park alert today starts an outbound NPS call. CLS 0.17 on desktop falls toward 0 if blocks reserve their height.                                                         | M      | Medium. A batch alerts endpoint adds API surface; a lazy approach loads facilities when a park block opens.                                                                                               | `client/src/components/ItineraryTimeline.tsx`, `client/src/components/InThePark.tsx`, `client/src/queries/parks.ts`, `server/src/routes/parksRouter.ts`, `server/src/services/parksService.ts` |
| 6    | Move the Maps API provider below the map views                                                    | Avoids loading the Maps script on Plan, Trips and Itinerary. Size is unmeasured. No new billed call; Google bills map loads only.                                                                                                       | S to M | Medium. Cannot be verified without a key; the load-failure fallback in `MapCanvas` must keep working.                                                                                                     | `client/src/main.tsx`, `client/src/components/GoogleMapsProvider.tsx`, `client/src/components/MapCanvas.tsx`                                                                                   |
| 7    | Size the Trips list photos                                                                        | 20 photos load on first paint of Trips, 2,462 KiB of 3,186 KiB here, although the cards use `loading='lazy'`. Real NPS sizes are unmeasured. Use `srcSet` and `sizes`, and the 150 px compact card height. PR #279 covers Explore only. | S      | Low                                                                                                                                                                                                       | `client/src/components/TripCard.tsx`, `client/src/pages/TripList.tsx`, `client/src/lib/npsImage.ts`                                                                                            |
| 8    | Slim and lean the park payloads                                                                   | List response shrinks about 31% unused fields, and a further 21% if `description` moves to a detail request. Server read time halves (0.30 to 0.125 ms per call). Gains are small once gzip is on.                                      | S      | Low. Client type and UI must agree on fields.                                                                                                                                                             | `server/src/services/parksService.ts`, `server/src/models/parkModel.ts`, `client/src/types.ts`                                                                                                 |
| 9    | Memoize map markers and reuse the cluster index                                                   | `clusterPins` costs 0.75 ms per render, and all markers re-render each time. Not worth doing before ranks 1 to 8. Unverifiable without a key.                                                                                           | S      | Low                                                                                                                                                                                                       | `client/src/components/ParksMap.tsx`, `client/src/components/MapMarker.tsx`, `client/src/lib/clusterPins.ts`                                                                                   |
| 10   | Give the trip list a `staleTime`, and cap `?ids=`                                                 | The trip list refetches on every mount and focus (`staleTime` 0) at 4 KB. `?ids=` accepts any count. Both are small.                                                                                                                    | S      | Low                                                                                                                                                                                                       | `client/src/queries/trips.ts`, `server/src/controllers/parksController.ts`                                                                                                                     |

Parked, with no action recommended now:

- Virtualising the park list, because pages hold 6 cards.
- New Mongo indexes, because 474 documents scan in under 1 ms.
- Replacing `axios` (57 KiB raw), because the API classes take it through the constructor.
- React rendering work, because every interaction costs under 12 ms of script.
