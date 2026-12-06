import type { FuelPrices } from '../types';

export const DEFAULT_VEHICLE_ID = 48904; // 2025 Toyota Sienna 2WD, fueleconomy.gov
export const DEFAULT_PASSENGERS = 7;

const roundTo = (value: number, decimals: number) => {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
};

export function estimateFuel({
  miles,
  mpg,
  pricePerGallon,
  passengers,
}: {
  miles: number;
  mpg: number;
  pricePerGallon: number;
  passengers: number;
}) {
  if (mpg <= 0) throw new Error('mpg must be greater than 0');
  const gallons = miles / mpg;
  const cost = gallons * pricePerGallon;
  return {
    gallons: roundTo(gallons, 1),
    cost: roundTo(cost, 2),
    costPerPerson: roundTo(cost / Math.max(passengers, 1), 2),
  };
}

export function pricePerGallonFor(
  fuelType: string,
  prices: FuelPrices,
): number {
  const type = fuelType.toLowerCase();
  if (type.includes('diesel')) return prices.diesel;
  if (type.includes('premium')) return prices.premium;
  if (type.includes('midgrade')) return prices.midgrade;
  return prices.regular;
}
