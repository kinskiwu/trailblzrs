# My trips photo sizes (#304)

Goal: first viewport of My trips at 390 px loads 500 KB of images or less.

1. Test first: a trip card with an NPS cover has a `srcset` and `sizes`; a non-NPS cover keeps its URL and has no `srcset`.
2. `npsImage.ts`: add `TRIP_CARD_IMAGE_WIDTHS` (480, 720) and `TRIP_CARD_IMAGE_WIDTH` (480).
3. `TripCard.tsx`: pass `imageSrcSet` and `TRIP_CARD_SIZES` to `PhotoCard`. Card width is the viewport minus a 20 px gutter each side below 1024 px, and a third of the 1200 px column with 12 px gaps from 1024 px.
4. Lazy loading already works. Chrome loads images within its lookahead distance, which grows on slow connections, so measure and record that instead of changing code.
5. Measure bytes at 390 px (DPR 3) and 1280 px (DPR 2) before and after, with real NPS photos.
6. Screenshots at 390 and 1280 px, light and dark; report JS gzip and precache.
7. Delete this plan in the last commit.
