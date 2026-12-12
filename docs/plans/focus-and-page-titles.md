# Focus and page titles (#39)

## Approach

- Add `usePageHeading(title)` in `client/src/lib/usePageHeading.ts`. It sets `document.title` to "<title> · Trailblzrs" and returns a callback ref for the page's `h1`.
- The ref focuses the heading after a navigation, not on the first page load. It refocuses when a loading state's heading is replaced and focus has fallen to `BODY`.
- Pages use it: Parks list and map, Plan, My trips, Itinerary and Not found. The map view gets a visually hidden `h1`.
- `StartPointPicker` focuses its input after a suggestion is chosen.
- Plan focuses its results region when a plan request settles.

## Tests

- `Plan.integration.tsx`: the title, focus on the Plan heading after a route change, focus on the results after Plan my route, and focus on the Start field after picking a suggestion.
- `Parks.integration.tsx` or `Trips.integration.tsx`: the title and heading focus after navigation.
