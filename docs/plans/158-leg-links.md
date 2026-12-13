# Plan for #158: per-leg links and the long-drive note

Design: `docs/design/2026-12-13-next-features.md`, section "4a".

1. Export `directionsUrl` from `client/src/lib/exportTrip.ts`.
2. Write `client/src/lib/stopLinks.ts`: `legLinks(from, via, to)` and `routeLegEnds(route, parks)`.
   Parks are `nps` points; the trip start and end are `google` points.
   Only `nps` points reach the private Apple builder.
3. Write `client/src/components/LegStopLinks.tsx`; it renders nothing when any point lacks coordinates.
4. Render it under every `Leg` in `ItineraryTimeline`, with the long-drive note.
5. Tests first: `stopLinks.test.ts` (three tests) and one `ItineraryTimeline.test.tsx`.
