# Load a car when fuel prices fail (#82)

## Steps

1. In `client/__tests__/Plan.integration.tsx`, add one parametrized test that picks a car with prices failing, spec failing, and both succeeding. Fold the existing failed-gas-price test into it.
2. In `loadVehicleSettings` (`client/src/queries/vehicles.ts`), let a fuel price error leave `pricePerGallon` as `Number.NaN` instead of rejecting.
3. In `client/src/pages/Plan.tsx`, when fuel prices failed and no price is set, the fuel estimate says gas prices are unavailable.
4. Take before and after screenshots at 390 and 1280 px with `/api/fuel-prices` failing.

## Out of scope

The hand-entered car save path, which #16 decides.
