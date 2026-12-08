import { jest } from '@jest/globals';
import { TripsService } from '../src/services/tripsService.js';
import type { StoredRoute, TripDay, VehicleSettings } from '../src/types.js';

type TripModel = ConstructorParameters<typeof TripsService>[0];

const tripDetails: TripDay[] = [
  { date: '2026-12-10', parkDetails: [], forecastDetails: [] },
];
const route: StoredRoute = {
  startPlaceId: 'S',
  endPlaceId: 'S',
  roundTrip: true,
  maxDriveHours: 6,
  days: [{ date: '2026-12-10', parkIds: [] }],
};
const vehicle: VehicleSettings = {
  vehicleId: 48904,
  label: '2025 Toyota Sienna 2WD',
  mpg: 36,
  fuelType: 'Regular Gasoline',
  passengers: 7,
  pricePerGallon: 3.64,
};

function stubTripModel() {
  const findOneAndUpdate = jest.fn(async () => ({ tripId: 'trip-1' }));
  const model = { findOneAndUpdate } as unknown as TripModel;
  return { findOneAndUpdate, service: new TripsService(model) };
}

describe('TripsService.updateTrip', () => {
  test('a PUT without route or vehicle clears the stored ones', async () => {
    const { findOneAndUpdate, service } = stubTripModel();

    await service.updateTrip('trip-1', tripDetails);

    expect(findOneAndUpdate).toHaveBeenCalledWith(
      { tripId: 'trip-1' },
      { $set: { tripDetails }, $unset: { route: '', vehicle: '' } },
      { new: true },
    );
  });

  test('a PUT with route and vehicle replaces them and clears nothing', async () => {
    const { findOneAndUpdate, service } = stubTripModel();

    await service.updateTrip('trip-1', tripDetails, { route, vehicle });

    expect(findOneAndUpdate).toHaveBeenCalledWith(
      { tripId: 'trip-1' },
      { $set: { tripDetails, route, vehicle } },
      { new: true },
    );
  });

  test('a PUT with only a route clears just the vehicle', async () => {
    const { findOneAndUpdate, service } = stubTripModel();

    await service.updateTrip('trip-1', tripDetails, { route });

    expect(findOneAndUpdate).toHaveBeenCalledWith(
      { tripId: 'trip-1' },
      { $set: { tripDetails, route }, $unset: { vehicle: '' } },
      { new: true },
    );
  });

  test('a PUT with only a vehicle clears just the route', async () => {
    const { findOneAndUpdate, service } = stubTripModel();

    await service.updateTrip('trip-1', tripDetails, { vehicle });

    expect(findOneAndUpdate).toHaveBeenCalledWith(
      { tripId: 'trip-1' },
      { $set: { tripDetails, vehicle }, $unset: { route: '' } },
      { new: true },
    );
  });
});
