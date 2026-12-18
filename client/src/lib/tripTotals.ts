import type { TripRoute, VehicleSettings } from '../types';
import { estimateFuel, isUsableVehicle, tripCostOf } from './fuel';

export interface TripTotals {
  miles: number;
  driveMinutes: number;
  fuelCost?: number;
  tripCost?: number;
}

export const tripTotals = (
  route: TripRoute,
  vehicle?: VehicleSettings,
  feesAndTolls = 0,
): TripTotals => {
  const miles = route.days.reduce((sum, day) => sum + day.distanceMiles, 0);
  const driveMinutes = route.days.reduce(
    (sum, day) => sum + day.driveMinutes,
    0,
  );
  const fuelCost =
    vehicle && isUsableVehicle(vehicle)
      ? estimateFuel({ miles, ...vehicle }).cost
      : undefined;
  return {
    miles,
    driveMinutes,
    fuelCost,
    ...(feesAndTolls > 0 && { tripCost: tripCostOf(fuelCost, feesAndTolls) }),
  };
};
