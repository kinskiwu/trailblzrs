# Bar clearance (#49)

## Goal

Fixed bars and bottom docks never cover a control that the browser scrolls into view.

## Steps

1. Add shared bar variables to `client/src/styles/tokens.css`: bar height, top and bottom insets with `env(safe-area-inset-*)`, and the clearance each side needs.
2. Set `scroll-padding-bottom` on the document in `client/src/styles/base.css`, and `scroll-padding-top` from 1024 px up.
3. Point the tab bar, the Plan, itinerary and trip tray docks, and the page paddings at those variables instead of `66px`, `88px` and `130px`.
4. Drop the itinerary day `scroll-margin-top`, which the document scroll padding now covers.
5. Measure the named controls in headless Chrome at 390x844, 844x390, 1180x820 and 1280x800, and take before and after screenshots.
