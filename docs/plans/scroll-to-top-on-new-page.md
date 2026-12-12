# Scroll to top on a new page (#60)

## Steps

1. In `client/__tests__/useScrollToTopOnNewPage.test.tsx`, test that a PUSH to a new path scrolls the window to the top, and that POP and search-only changes do not.
2. Add `client/src/lib/useScrollToTopOnNewPage.ts`: on a pathname change that is not a POP, call `window.scrollTo(0, 0)` in a layout effect. Call it in `client/src/App.tsx`.
3. In `client/__tests__/usePageHeading.test.tsx`, test that the heading is focused with `preventScroll`.
4. In `client/src/lib/usePageHeading.ts`, focus the heading with `{ preventScroll: true }`.
5. Capture `/parks` before and after at 390 and 1280 px under `docs/screenshots/60/`.
