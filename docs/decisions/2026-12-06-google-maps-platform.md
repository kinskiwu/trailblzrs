# Decision: Google Maps Platform for map, place search, reverse lookup and routing

Date: 2026-12-06. Decided by: repo owner.

This replaces the earlier non-goal "Any Google API" and the earlier "no Google APIs" constraint. The owner approved the recommendations with the words "Approve as recommended".

- **Platform:** Google Maps Platform supplies the map (Maps JavaScript API), place search (Places API (New)), reverse lookup (Geocoding API) and routing (Routes API). Google's terms bar using its geocoding, places and routing content with a non-Google map, so one provider covers all four.
- **S1, MapLibre on any screen:** no. Every map is a Google map, including the Explore map.
- **S2, budget:** a hard budget of $5 per month and no per-day quota check. Amended 2026-12-07, in the owner's words: "No need to check the daily quotas. I've set a hard budget for $5 per month". A Cloud Billing budget alerts and does not itself stop spending. The owner says free-trial accounts cannot set quotas, so set per-day quotas if the account is upgraded.
- **S3, host:** Render. Amended 2026-12-16 by the [deploy decision](2026-12-16-deploy-to-render.md). Render shares its outbound IP ranges across every service in a region, so the server key keeps only its API restriction.
- **New billed calls:** each new billed Google Maps Platform call needs the owner's approval before it is built. Ask first, naming the API, when it fires and how often. Added 2026-12-13 with the next-features design.
