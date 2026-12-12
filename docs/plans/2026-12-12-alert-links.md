# Alert links (#36)

## Goal

A park alert with an empty or blank URL shows its title as plain text. An alert with a URL opens in a new tab with `rel="noopener noreferrer"`.

## Steps

1. Add a parametrized test in `client/__tests__/Trips.integration.tsx` for empty, blank and present URLs, through the `getAlerts` stub.
2. In `client/src/components/ItineraryTimeline.tsx`, render the alert title as a link only when the URL has non-blank text.
3. Capture before and after screenshots at 390 and 1280 px under `docs/screenshots/36/`.

The itinerary timeline is the only place that renders alert links. `ParksMap.tsx` shows an alert count only.
