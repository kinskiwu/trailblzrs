# Client reads park facilities (#210)

1. Test first: `ParksApi.getFacilities` happy path and failure, `isParkFacilitiesRequest` table.
2. Add `ParkFacilities` types, `ParksApi.getFacilities`, `useParkFacilities` (24 h `staleTime`, `offlineFirst`).
3. Add `isParkFacilitiesRequest`, `CACHE_NAMES.parkFacilities` and the NetworkFirst `runtimeCaching` rule.
4. Delete this plan in the last commit.
