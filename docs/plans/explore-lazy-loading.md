# Explore lazy loading

Explore replaces its Next and Previous pager with a list that grows as the user scrolls. This plan records the research and the decisions. Phase 2 builds it after the filter-chips PR merges.

## Today

- `ParksList` and `ParksSummary` both read `useCurrentParksPage`, which calls `useParksPage` with `page` from the URL. `Pagination` writes `?page=N`.
- `PARKS_PAGE_SIZE` is 12 in `client/src/api/ParksApi.ts`. The server allows up to 24 (`MAX_PAGE_SIZE` in `ParksController.ts`).
- `ParksApi.getParks` returns `parks`, `pageCount` and `total`. The summary line shows `total`.
- A park sheet opens with `park=<id>` and closes with `navigate(-1)`. `Explore` stays mounted while it is open.
- The router is `BrowserRouter`. React Router's `<ScrollRestoration>` is "not available with Declarative" mode, so the browser restores scroll on Back.
- The window scrolls. There is no inner scroller and no footer on Explore. The fixed tab bar follows `<main>` in the DOM.
- The repo has no observer helper (grep for `IntersectionObserver` and `useInView` finds none). TanStack Query has none.

## Decisions

### Loading pattern: auto-load, then a button, on every device

- The first three pages load on their own through an `IntersectionObserver` sentinel. After 72 parks a "Show 24 more" button takes over. It reads "72 of 471 parks".
- One behaviour for phone, iPad and desktop. No source separates the devices, and a device switch adds branches without evidence.
- The button keeps the tab bar and tray reachable by keyboard, and it tells the user where the list ends.
- The cap is one constant, `AUTO_LOAD_PAGES`. Raising it makes the list closer to endless.
- Page size becomes 24. It fills whole rows in two and three columns and is the server maximum. It needs fewer requests than 12 per page.
- The sentinel sits below the list with `rootMargin` of about 800 px, so the next page arrives before the user reaches the end. While a page loads, two skeleton rows show at the tail.

Why not pure infinite scroll: Nielsen Norman Group says it can leave the footer unreachable and suits goal-less browsing, not comparing. Baymard (via Smashing) found Load More with lazy loading best for search. Google's mobile Search auto-loads and then shows "See more", which is this hybrid.

### Package: `react-intersection-observer`

- `CLAUDE.md` says to use a maintained package before writing a helper. Version 11.0.1, published 2026-08-26, about 7.8 million downloads a week.
- Its `useInView` takes `rootMargin` and `skip`, and its `test-utils` mock the observer under jsdom.
- Pin it exactly in `client/package.json`.
- Checked and rejected: `react-infinite-scroll-component` (no release since 2026-06) and `@tanstack/react-virtual` (see Memory).

### Back, tabs and scroll position

- Closing a park sheet is a `navigate(-1)` inside the same mounted page. The list and scroll position stay as they are.
- Leaving Explore for another tab unmounts it. `useInfiniteQuery` keeps every loaded page in the cache (`gcTime` default 5 minutes), so the full list renders on return and the browser restores the scroll.
- Unverified: whether the browser restores a deep scroll when a SPA renders the content after the pop. Phase 2 measures this first on all sizes. If it fails, a small hook saves `scrollY` in `history.state` (not storage) and restores it once the cached pages render. Add it only if the measurement fails.
- Back after more than 5 minutes refetches the list from the start. This is accepted.

### URL

- The URL holds filters, sort, search text and `park=<id>`. It no longer holds `page`.
- A shared or reloaded link opens the top of the filtered list. A deep scroll position is not worth a URL, and a reload would refetch every page up to it.
- Old `?page=3` links work: the param is ignored.
- Delete `page`, `setPage`, `parsePage`, the `page: null` resets in `useParksFilters`, the past-last-page effect in `ParksList`, and `pageCount`. `getParks` returns `total`.
- `park=<id>` for a park not yet loaded keeps working through `useParksByIds`.

### Keyboard and screen reader

- Auto-load never moves focus.
- A visually hidden `role="status"` region says "24 more parks loaded, 72 of 471 shown" after each append. WCAG 4.1.3 recommends `role="status"` for this. It stays silent on the first page.
- The list stays a plain `ul`. Roselli says `role="feed"` does not fix the keyboard problems, and the app has no articles.
- Tab reaches the "Show more" button, then the tab bar. The auto-load cap guarantees this, since an endless sentinel would keep loading ahead of Tab.
- Pressing the button keeps focus on it. When the last page loads, the button becomes a "That is all 471 parks" line that takes focus (`tabIndex={-1}`), so focus is not lost.
- Focus must not hide behind the tray or bars. `scroll-padding-bottom` already clears them; Phase 2 checks it with the tray showing.
- I found no authoritative source for focusing the first new item. The plan does not do it.

### Map button and tray

- Both are `position: fixed`, so a growing list does not move them.
- The Map button floats over the left of the bottom band. The "Show more" button needs bottom margin so the Map button never covers it. Phase 2 checks this with and without picks.
- `.screen` already pads the bottom by `--bar-clearance-bottom`, which includes the tray.

### Memory and network for 471 parks

- At most 20 pages of 24. All rows stay in the DOM. Thumbnails already use `loading="lazy"` and 72 px `srcset`.
- No virtualization. No source gives a threshold, and the TanStack Virtual docs only hint at tens of thousands of rows. Safari has no scroll anchoring and defers scroll writes during momentum, so virtual lists carry known risk.
- No `maxPages`. Its docs pair it with `getPreviousPageParam`, and a page of 24 rows is small.
- Park pages are not in the service worker's runtime cache, so offline loads fail and show the error state.
- A stale infinite query refetches every loaded page one after another. Set `refetchOnWindowFocus: false` and `refetchOnReconnect: false` on it, and keep `staleTime` at five minutes. A phone tab switch must not trigger 20 requests.
- Flatten pages with a dedupe on `parkId`. Offset paging can repeat a row if the catalog changes between pages, and the new sorts will page the same way.

### Filters, sort, failures

- The query key holds filters and sort, not the page. A change starts again at page 1. `keepPreviousData` stays, and TanStack documents that it works with infinite queries.
- A failed first page keeps today's `ErrorNotice`.
- A failed next page keeps the loaded list. `isFetchNextPageError` swaps the sentinel for `ErrorNotice` with Retry, so auto-load cannot loop. Offline shows the same notice through its offline copy.
- `retry: false` and `networkMode: 'offlineFirst'` stay.
- "Nearest to me" and "Most visited" only add a `sort` value to the key. They need no change here.

## Phase 2 build

- Files: `client/src/queries/parks.ts` (an infinite query that `useCurrentParksPage` wraps for the list and the summary), `ParksApi.ts`, `ParksList.tsx`, `useParksFilters.ts`, a new `LoadMoreParks` component with its CSS module. `Explore.tsx` should need no edit.
- The summary keeps the full `total` from the first page. `AUTO_LOAD_PAGES` is the only knob for the hybrid.
- Delete `Pagination.tsx`, `Pagination.module.css`, `Pagination.test.tsx` and the `page` and Next-page cases in `client/__tests__`.
- Tests first, through `ApiProvider` stubs and a fresh `QueryClient` with `retry: false`: next page loads on intersect; the button takes over after three pages; a failed next page keeps the list and retries; a filter change returns to page 1.
- Walk it at 390, 768 and 1024 px (portrait and landscape) and 1280 px. Test iPad Safari in the iOS Simulator, since no source covers overscroll or toolbar changes on iPad.

## Sources

- Nielsen Norman Group, infinite scrolling tips: https://www.nngroup.com/articles/infinite-scrolling-tips/ (footer, Load More, save the user's place).
- Nielsen Norman Group, pagination alternatives: https://www.nngroup.com/articles/alternatives-pagination-listing-pages/ (Show More on mobile, show counts).
- Baymard, items loaded by default: https://baymard.com/blog/number-of-items-loaded-by-default (Load More with lazy loading; 15 to 30 items on mobile).
- Google, continuous scrolling in mobile Search: https://blog.google/products-and-platforms/products/search/continuous-scrolling-mobile/ (auto-load then "See more").
- Smashing Magazine, relaying Baymard's 2016 test: https://smashingmagazine.com/2016/03/pagination-infinite-scrolling-load-more-buttons
- WAI-ARIA feed pattern: https://www.w3.org/WAI/ARIA/apg/patterns/feed/. Roselli: https://adrianroselli.com/2014/05/so-you-think-you-built-good-infinite.html.
- WCAG 4.1.3: https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html. University of Arizona focus guide: https://accessibility.arizona.edu/web-apps/focus-management.
- TanStack Query: https://tanstack.com/query/v5/docs/framework/react/guides/infinite-queries, https://tanstack.com/query/v5/docs/framework/react/reference/useInfiniteQuery, https://tanstack.com/query/v5/docs/framework/react/guides/paginated-queries.
- React Router `ScrollRestoration`: https://reactrouter.com/api/components/ScrollRestoration. MDN: IntersectionObserver, `rootMargin`, `history.scrollRestoration`.
- Package data: npm downloads API and ecosyste.ms, read 2026-12-17.

## Could not verify

- How AllTrails, Airbnb, Google Maps lists and Wanderlog load their lists. Only third-party scrapers and developer samples turned up. None of them informs this plan.
- Behaviour on tablets for any of them.
- Whether `data` stays intact after a failed `fetchNextPage` (the docs do not say; Phase 2 tests it) and whether `fetchNextPage` stays pending while offline.
- Sentinel behaviour during iPad rubber-band scrolling, and iPad Safari toolbar effects on the sentinel.
- A deep-scroll restore guarantee on Back for async content.
- Whether `maxPages` strictly needs `getPreviousPageParam`. The plan does not use it.
