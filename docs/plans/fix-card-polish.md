# Trip card polish (#68)

## Steps

1. Test first in `client/__tests__/Trips.integration.tsx`: a named card shows its date range, the link name holds it, and an NPS cover asks for `?width=`.
2. `TripCard.tsx`: put the date range in a named trip's subtitle, add it to the accessible name, and size NPS cover URLs with `?width=`.
3. `TripCard.module.css` and `Itinerary.module.css`: give the glass pills a dark backdrop that holds 4.5:1 over a white photo.
4. Measure contrast over a bright and a dark photo, and take before and after screenshots at 390 and 1280 px.

## Limits

- `PhotoCard` and `Itinerary.tsx` stay unchanged, so the pill overrides target the `GlassPill` span from the card and cover-action classes.
