# Visit date has one home (#159)

Design: `docs/design/2026-12-13-next-features.md`, "Visit date has one home" and "Phase 1".

1. `lib/visitDate.ts`: `visitDateWindow`, `isInVisitWindow`; `useForecast`, the field and Plan read it.
2. Extract `VisitDateField({ label })`; `ActionControls` keeps State and Sort.
3. `VisitDateSheet` over `Sheet`; `Parks` owns its open state and the pending park.
4. `decideToggle` and `useParkToggle` replace the copies in `ParksList` and `ParksMapView`.
5. `TripTray` shows the date line and calls `onChangeDate`.
6. Plan's "Leave on" becomes `VisitDateField`; `planForm.startDate` goes; `startEditing` empties `visitDate`.
