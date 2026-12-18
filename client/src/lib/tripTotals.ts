import type { TripRoute, VehicleSettings } from '../types';
import { estimateFuel, feesOf, isUsableVehicle, tripCostOf } from './fuel';

export interface TripTotals {
  miles: number;
  driveMinutes: number;
  fuelCost?: number;
  feesAndTolls?: number;
  tripCost?: number;
}

export const tripTotals = (
  route: TripRoute,
  vehicle?: VehicleSettings,
): TripTotals => {
  const miles = route.days.reduce((sum, day) => sum + day.distanceMiles, 0);
  const driveMinutes = route.days.reduce(
    (sum, day) => sum + day.driveMinutes,
    0,
  );
  if (!vehicle || !isUsableVehicle(vehicle)) return { miles, driveMinutes };

  const fuelCost = estimateFuel({ miles, ...vehicle }).cost;
  const feesAndTolls = feesOf(vehicle);
  return {
    miles,
    driveMinutes,
    fuelCost,
    ...(feesAndTolls && {
      feesAndTolls,
      tripCost: tripCostOf(fuelCost, feesAndTolls),
    }),
  };
};
