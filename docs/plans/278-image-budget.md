# Explore image budget (#278)

Goal: first viewport of Explore at 390 px loads 400 KB of images or less.

1. Test first: shelf `srcset` and `sizes`, featured `loading` and `fetchpriority`, non-NPS URLs unchanged.
2. `npsImage.ts`: add `SHELF_IMAGE_WIDTH` (480) and `SHELF_IMAGE_WIDTHS` (320, 480, 800).
3. `ParksList.tsx`: shelf `srcSet` with `SHELF_SIZES`; featured `sizes` capped at 333 px below 768 px.
4. `PhotoCard.tsx`: optional `priority` prop gives eager loading and `fetchPriority='high'`; featured card sets it.
5. Measure before and after, take screenshots, report JS gzip and precache.
6. Delete this plan in the last commit.
