# Trip draft reducer (#147)

1. Write `tripDraftReducer` tests, one per event plus `draftReset` returning `EMPTY_DRAFT`; watch them fail.
2. Add `client/src/contexts/tripDraftReducer.ts` with the state groups, events and `EMPTY_DRAFT`.
3. Move the provider onto one `useReducer`; keep the `useTripDraft()` fields consumers use.
4. Move the visit date field's text into the `visitDate` group so `draftReset` clears it; drop `resetCount`.
5. Drop `currentTripId`; the trip being edited lives under `editing`. Update `Itinerary`, `Parks` and the tests.
6. Run lint, typecheck and tests in `client/` and `server/`.
7. Delete this plan in the last commit.
