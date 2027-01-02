import { tripTotals } from '../src/lib/tripTotals';
import type { TripRoute, VehicleSettings } from '../src/types';

const place = {
  placeId: 'denver',
  label: 'Denver, CO',
  lat: 39.74,
  lon: -104.99,
};
const day = (distanceMiles: number, driveMinutes: number) => ({
  date: '2026-12-10',
  parkIds: [],
  driveMinutes,
  distanceMiles,
  longDrive: false,
});
const route: TripRoute = {
  start: place,
  end: place,
  roundTrip: true,
  maxDriveHours: 6,
  days: [day(100, 90), day(260, 270)],
  geometry: [],
};
const vehicle: VehicleSettings = {
  vehicleId: 1,
  label: 'Test car',
  mpg: 30,
  fuelType: 'Regular Gasoline',
  passengers: 4,
  pricePerGallon: 3,
};

describe('tripTotals', () => {
  test('sums miles and drive minutes over the days and prices the fuel from the vehicle', () => {
    expect(tripTotals(route, vehicle)).toEqual({
      miles: 360,
      driveMinutes: 360,
      fuelCost: 36,
    });
  });

  test('adds fees and tolls to the fuel cost, and leaves the fuel-only total when they are 0 or blank', () => {
    expect(tripTotals(route, vehicle, 35)).toEqual({
      miles: 360,
      driveMinutes: 360,
      fuelCost: 36,
      tripCost: 71,
    });
    expect(tripTotals(route, vehicle, 0).tripCost).toBeUndefined();
    expect(tripTotals(route, vehicle).tripCost).toBeUndefined();
  });

  test('counts fees and tolls alone when there is no usable vehicle', () => {
    expect(tripTotals(route, undefined, 35)).toEqual({
      miles: 360,
      driveMinutes: 360,
      tripCost: 35,
    });
  });

  test('leaves the fuel cost out without a vehicle, a usable mpg or a gas price', () => {
    expect(tripTotals(route).fuelCost).toBeUndefined();
    expect(tripTotals(route, { ...vehicle, mpg: 0 }).fuelCost).toBeUndefined();
    expect(
      tripTotals(route, { ...vehicle, pricePerGallon: 0 }).fuelCost,
    ).toBeUndefined();
  });
});
