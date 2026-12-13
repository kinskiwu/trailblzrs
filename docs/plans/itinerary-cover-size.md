# Itinerary cover size (#80)

## Steps

1. Move the nps.gov resize helper out of `client/src/components/TripCard.tsx` into `client/src/lib/npsImage.ts`. It exports the 1000 px card width, a URL function and a `srcset` function. Both return non-NPS URLs unchanged.
2. Write failing integration tests in `client/__tests__/Trips.integration.tsx`: an NPS cover has `src` at `?width=1000` and a `srcset` of 1000, 1600 and 2400 widths; a non-NPS cover keeps its URL with no `srcset`.
3. Give the cover in `client/src/pages/Itinerary.tsx` that `src`, `srcset` and `sizes="(min-width: 1200px) 1200px, 100vw"`.

## Widths

The cover is at most 1200 px wide. A 2x phone at 390 px needs 780 px and picks the 1000 px card URL. A 1x desktop picks 1600 px, and a 2x desktop picks 2400 px.
