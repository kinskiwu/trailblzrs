# Fuel note (#212)

1. Test first: a `fuelInside` table, the service asserting the new fields, and a UI table for `yes`, `no` and `unknown`.
2. Add `parkFuelNotes.ts` with the 17 owner-approved rows and a pure `fuelInside(parkCode)` in `parkFacilitiesParsing.ts`.
3. Store `parkCode` with each copy so a fresh copy serves the note without a park lookup; the service adds `fuelInside` and `nearestTown` at read time.
4. Show the note in `InThePark.tsx`, link it to the park's NPS page, and list the fields in `docs/Trailblzrs-Api-Design.md`.
5. Add before and after screenshots under `docs/screenshots/212/`, and delete this plan in the last commit.
