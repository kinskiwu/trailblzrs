# One Explore route holds list, map and the open card (#232)

1. `useExploreView()` in `hooks/` reads `view` and `park` and writes them through `mergeSearchParams`. `showView` keeps every other param, including `page` and `saved`, and clears `park`. `openPark` pushes, or replaces when a card is already open.
2. `ParksMap` reads the open card from the hook instead of local state. `ParksViewToggle` calls `showView`.
3. `/map` redirects to `/?view=map` with its params. `activeTab` and `TabBar` drop `/map`.
4. `useScrollToTopOnNewPage` already compares the pathname only; a test pins that a view change does not scroll.
5. After the chip row (#216) merges: recut, rename `Parks.tsx` to `Explore.tsx`, and make its body switch on `view` read from the hook.
6. Tests: the hook (view, page and card history), the redirect and toggle through the app, and the tab bar and scroll cases added to the existing tests.
