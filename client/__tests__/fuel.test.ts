import { validateTripBody } from '../../server/src/services/requestValidation';
import {
  MAX_MPG,
  MIN_MPG,
  estimateFuel,
  formatGasPrice,
  hasGallonPrice,
  isUsableVehicle,
  pricePerGallonFor,
} from '../src/lib/fuel';

describe('estimateFuel', () => {
  test('1,200 miles at 20 mpg and $4.00 is 60.0 gal, $240.00, $34.29 each for 7', () => {
    expect(
      estimateFuel({
        miles: 1200,
        mpg: 20,
        pricePerGallon: 4,
        passengers: 7,
      }),
    ).toEqual({ gallons: 60, cost: 240, costPerPerson: 34.29 });
  });

  test('guards passengers < 1 as 1 and mpg <= 0 by throwing', () => {
    const base = { miles: 100, mpg: 25, pricePerGallon: 4 };
    expect(estimateFuel({ ...base, passengers: 0 }).costPerPerson).toBe(16);
    expect(() => estimateFuel({ ...base, mpg: 0, passengers: 2 })).toThrow();
    expect(() => estimateFuel({ ...base, mpg: -5, passengers: 2 })).toThrow();
  });
});

describe('vehicle input guards', () => {
  const usable = { mpg: 36, passengers: 7, pricePerGallon: 3.64 };

  test.each([
    { mpg: 4 },
    { mpg: 151 },
    { passengers: 0 },
    { passengers: 16 },
    { passengers: 2.5 },
    { passengers: NaN },
    { pricePerGallon: -1 },
    { pricePerGallon: 21 },
    { pricePerGallon: NaN },
  ])('isUsableVehicle rejects %p', (change) => {
    expect(isUsableVehicle(usable)).toBe(true);
    expect(isUsableVehicle({ ...usable, ...change })).toBe(false);
  });

  test.each([
    { mpg: MIN_MPG, accepted: true },
    { mpg: MAX_MPG, accepted: true },
    { mpg: MIN_MPG - 0.1, accepted: false },
    { mpg: MAX_MPG + 0.1, accepted: false },
  ])('the server accepts $mpg mpg: $accepted', ({ mpg, accepted }) => {
    const vehicle = { ...usable, label: 'Your car', mpg };

    expect(validateTripBody({ parkSelections: [], vehicle }).ok).toBe(accepted);
  });

  test('prices liquid fuels by type and gives none for electricity', () => {
    const prices = { regular: 3, midgrade: 3.5, premium: 4, diesel: 4.5 };
    expect(pricePerGallonFor('Premium Gasoline', prices)).toBe(4);
    expect(pricePerGallonFor('Diesel', prices)).toBe(4.5);
    expect(pricePerGallonFor('Electricity', prices)).toBe(0);
    expect(hasGallonPrice('Regular Gasoline')).toBe(true);
    expect(hasGallonPrice('Electricity')).toBe(false);
  });
});

describe('formatGasPrice', () => {
  test.each([
    [3.1, '3.10'],
    [4, '4.00'],
    [3.639, '3.64'],
  ])('formats %s as %s', (value, text) => {
    expect(formatGasPrice(value)).toBe(text);
  });
});
