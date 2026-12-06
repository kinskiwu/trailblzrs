import { estimateFuel } from '../src/lib/fuel';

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
