# Park photo sizes (#85)

## Goal

The parks list, park detail and itinerary stop thumbnails ask nps.gov for resized photos through `client/src/lib/npsImage.ts`.

## Widths

- Parks list cards and the featured card use `CARD_IMAGE_WIDTH` (1000). A desktop card is about 380 px wide, so it needs 760 px at 2x. A phone card crops a 3:2 photo to 190 px tall, so the photo shows 285 px wide and needs 570 px.
- Park detail uses 1000. Its photo is at most 528 px wide in the 560 px sheet, so it needs about 1056 px at 2x.
- Sharing 1000 px lets the detail sheet, trip cards and the itinerary cover reuse one cached photo per park.
- Itinerary thumbnails use 216. A 72 px square crops a 3:2 photo to 108 px wide, so it needs 216 px at 2x.

## Steps

1. Add `client/__tests__/parkPhotos.test.tsx`: one parametrized test renders each view with an NPS photo and a non-NPS photo and asserts the `src`.
2. Route each image through `npsImageUrl` and add `decoding="async"`. Keep `loading="lazy"` on the list cards and thumbnails.
3. Capture before and after screenshots of the parks list and park detail at 390 and 1280 px under `docs/screenshots/85/`.
