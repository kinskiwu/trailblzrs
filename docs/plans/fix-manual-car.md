# Save a hand-entered car with its trip (#16)

The decision is `docs/decisions/2026-12-12-hand-entered-car.md`.

## Server

- `validateVehicle` in `server/src/services/requestValidation.ts` accepts a vehicle with no `vehicleId` or `fuelType`, and rejects `vehicleId: 0` and an empty `fuelType`.
- `VehicleSettings` in `server/src/types.ts` makes both fields optional. The Mongoose `vehicleSchema` already allows missing fields.
- Tests: a parametrized case in `server/__tests__/requestValidation.test.ts`, and a save-and-reload case in `server/__tests__/trips.integration.ts`.

## Client

- `VehicleSettings` in `client/src/types.ts` makes both fields optional.
- `client/src/pages/Plan.tsx` treats a vehicle with no `vehicleId` as hand-entered. "Use this plan" keeps a usable hand-entered car instead of dropping it.
- When the car lookup works, the hand-entry card offers a way back to the car picker.
- Test: one case in `client/__tests__/Trips.integration.tsx` saves a hand-entered car, then edits the trip.
