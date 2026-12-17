# Plan screen centering (#346)

## Goal

On desktop, the Plan screen stays in one centered column until the user first plans a route. From then on it keeps the two-column layout, even while an edit clears the result or a new plan is pending.

## Steps

1. In `client/__tests__/Plan.integration.tsx`, add a failing test. The page has no `planned` class before planning. It has the class after planning, and keeps it after the drive slider changes.
2. In `client/src/pages/Plan.tsx`, add `styles.planned` to the page once `planTrip` leaves its idle state.
3. In `client/src/pages/Plan.module.css`, at 1024 px and up, narrow `.page:not(.planned)` to the form column. Apply the two-column grid only under `.planned`.
4. Recapture the 1280 px after screenshots and check that 390 and 820 px still match the before shots.
