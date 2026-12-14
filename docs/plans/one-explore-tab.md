# One Explore tab (#186)

1. Add `activeTab(pathname)` in `TabBar.tsx`; drop the Map tab and rename Home to Explore; the Explore link keeps `location.search`.
2. Move `update` to `lib/mergeSearchParams.ts` and `useParksFilters` to `hooks/useParksFilters.ts`; `saved=1` makes the hook return no filters; `showSaved` drops every filter and `page`; filter changes drop `saved`.
3. Add `savedPins(parks)` in `lib/savedPins.ts`; `ParksMapView` reads `useSavedParks()` in Saved mode and makes no pins request.
4. Saved failure and empty messages with Retry and an Explore link, on list and map.
5. Remove the Map shortcut from the Home header.
