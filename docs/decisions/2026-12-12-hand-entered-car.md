# Decision: a hand-entered car is a vehicle with no `vehicleId`

Date: 2026-12-12. Decided by: repo owner.

A trip could not store a car entered by hand, because its vehicle needed a fueleconomy.gov `vehicleId` and a `fuelType`. Issue #16 asked the owner how to store one. The owner approved optional fields in the words "Yes, start both".

- **Stored shape:** `vehicleId` and `fuelType` are optional on a trip's vehicle. A vehicle with no `vehicleId` is a hand-entered car.
- **Validation:** a `vehicleId`, when given, is a positive integer, so `0` fails. A `fuelType`, when given, is non-empty. `label`, `mpg`, `passengers` and `pricePerGallon` stay required with their ranges.
- **Label:** the planner sends "Your car" as a hand-entered car's label.
- **Rejected:** reserving `vehicleId: 0` for a hand-entered car, because it makes 0 a magic value.
- **Existing trips:** every stored vehicle has both fields, so none needs a migration.
