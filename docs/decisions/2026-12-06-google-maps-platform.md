# Decision: Google Maps Platform for map, place search, reverse lookup and routing

Date: 2026-12-06. Decided by: repo owner.

This replaces the non-goal "Any Google API" in `docs/superpowers/specs/2026-12-06-finish-trailblzrs-design.md` and the finish plan's "no Google APIs" constraint. The owner approved the recommendations in `docs/superpowers/plans/2026-12-06-google-maps-migration.md` with the words "Approve as recommended".

- **Platform:** Google Maps Platform supplies the map (Maps JavaScript API), place search (Places API (New)), reverse lookup (Geocoding API) and routing (Routes API). Google's terms bar using its geocoding, places and routing content with a non-Google map, so one provider covers all four.
- **S1, MapLibre on any screen:** no. Every map is a Google map, including the Explore map.
- **S2, budget:** a $5 budget alert plus per-day quotas on each API. A budget only alerts, so the quotas are the hard cap.
- **S3, host:** undecided. Until the host is chosen, the server key has only its API restriction and no IP restriction.

The design is the "Google Maps Platform" section of the spec. The tasks are in `docs/superpowers/plans/2026-12-06-google-maps-migration.md`.
