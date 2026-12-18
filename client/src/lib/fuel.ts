import type { FuelPrices, VehicleSettings } from '../types';

export const DEFAULT_VEHICLE_ID = 48904; // 2025 Toyota Sienna 2WD, fueleconomy.gov
export const DEFAULT_PASSENGERS = 1;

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

export const formatGasPrice = (value: number) => value.toFixed(2);

const PRICE_KEY_BY_FUEL_WORD: [string, keyof FuelPrices][] = [
  ['diesel', 'diesel'],
  ['premium', 'premium'],
  ['midgrade', 'midgrade'],
  ['regular', 'regular'],
  ['gasoline', 'regular'],
  ['e85', 'regular'],
];

const priceKeyFor = (fuelType: string): keyof FuelPrices | null => {
  const type = fuelType.toLowerCase();
  return (
    PRICE_KEY_BY_FUEL_WORD.find(([word]) => type.includes(word))?.[1] ?? null
  );
};

export const hasGallonPrice = (fuelType: string) =>
  priceKeyFor(fuelType) !== null;

export function pricePerGallonFor(
  fuelType: string,
  prices: FuelPrices,
): number {
  const key = priceKeyFor(fuelType);
  return key ? prices[key] : 0;
}

export const MAX_FEES_AND_TOLLS = 100_000;

export const isValidFees = (amount: number) =>
  amount >= 0 && amount <= MAX_FEES_AND_TOLLS;

export const feesOf = ({
  feesAndTolls = 0,
}: Pick<VehicleSettings, 'feesAndTolls'>) =>
  feesAndTolls > 0 ? feesAndTolls : undefined;

// The parts are rounded first so the shown sum adds up.
export const tripCostOf = (fuelCost: number, feesAndTolls: number) =>
  Math.round(fuelCost) + Math.round(feesAndTolls);

// Same bounds as the server's vehicle validation.
export const isUsableVehicle = ({
  mpg,
  passengers,
  pricePerGallon,
  feesAndTolls,
}: Pick<
  VehicleSettings,
  'mpg' | 'passengers' | 'pricePerGallon' | 'feesAndTolls'
>) =>
  mpg >= 5 &&
  mpg <= 150 &&
  Number.isInteger(passengers) &&
  passengers >= 1 &&
  passengers <= 15 &&
  pricePerGallon >= 0 &&
  pricePerGallon <= 20 &&
  (feesAndTolls === undefined || isValidFees(feesAndTolls));
