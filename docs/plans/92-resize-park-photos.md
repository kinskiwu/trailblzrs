# Resize the remaining park photos (#92)

## Widths

- Tray faces (30 px), picked-sheet rows (44 px) and map bubbles (46 px) request 96 px.
- The map peek photo (84 px) requests 168 px.
- The featured card keeps `src` at 1000 px and adds a `srcSet` of 1000, 1600 and 2400 px, shared with the itinerary cover.

## Steps

1. Extend `client/__tests__/parkPhotos.test.tsx` and `ParksMap.integration.tsx`; see them fail.
2. Add the width constants to `client/src/lib/npsImage.ts`; use `npsImageUrl` in the four components.
3. Add a `srcSet` prop to `PhotoCard`; pass it from `ParksList`.
4. Screenshots, checks, delete this plan.
