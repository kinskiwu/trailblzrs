# Error and offline notices (#289)

1. Test first: `loadFailureKind` maps offline, 5xx and other errors; `ErrorNotice` shows the kind's copy, never `error.message`, and `Try again` calls `onRetry`; under the offline banner a page with nothing saved says `Not saved on this phone yet`.
2. Add `loadFailureKind` in `client/src/lib/`, reusing `isNetworkError` and `isServerError`.
3. Add `ErrorNotice` and `OfflineNotice` with CSS Modules and role tokens only.
4. Swap the load-failure sites in `TripList`, `ParksList`, `ParksMapView`, `SavedParksNotice` and `Itinerary` for `ErrorNotice`, and the three banners for `OfflineNotice`.
5. Apply the remaining approved strings (R5 to R10, R12, S1) and update the test assertions that quote the old text.
6. Measure precache and main JS gzip before and after, take screenshots, delete this plan.
