# Map card opens details and asks for a date (#194)

1. `ParksMap` drops `canAdd`. The card gains a heart, and a Details button that opens `ParkDetail`; a failed record shows the pin's name and Details reads Retry.
2. `ParksMapView` takes `onNeedVisitDate` and passes `useParkToggle`'s `toggle`, the same add rule as the list.
3. `Parks` builds the tray and the date sheet once for both views, and the map view uses them.
4. `TabBar` treats `/map` like Explore for docking, and the card lifts clear of the tray.
5. Tests: the happy path on `/map?q=yose`, one parametrized edge test, and the two `Parks.integration.tsx` map tests whose behaviour changes.
