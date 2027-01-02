import type { SessionUser } from '../src/auth.js';
import { TripsService } from '../src/services/tripsService.js';
import type { StoredRoute, TripDay, VehicleSettings } from '../src/types.js';
import {
  ForbiddenError,
  NotFoundError,
  UpstreamUnavailableError,
} from '../src/errors.js';
import { stubTripModel } from './support/stubs.js';

const NOW = Date.parse('2026-12-13T00:00:00Z');
const owner: SessionUser = { userId: 'u1', name: 'Ana Wu' };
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

// Trips saved before revisions existed have no stored field, so revision 0 matches a missing one.
const ANY_REVISION_ZERO = { $in: [0, null] };

function buildService() {
  const tripModel = stubTripModel();
  tripModel.findOneAndUpdate.mockResolvedValue({
    tripId: 'trip-1',
    revision: 1,
  });
  return { tripModel, service: new TripsService(tripModel.model, () => NOW) };
}

describe('TripsService.createTrip', () => {
  test('stores the owner beside the trip, its name and its cover image', async () => {
    const { tripModel, service } = buildService();

    await service.createTrip(
      owner,
      tripDetails,
      { vehicle, name: 'Fall trip', coverImage: 'https://img/a.jpg' },
      'trip-1',
    );

    expect(tripModel.findOneAndUpdate).toHaveBeenCalledWith(
      { tripId: 'trip-1' },
      {
        tripId: 'trip-1',
        tripDetails,
        ownerId: 'u1',
        ownerName: 'Ana Wu',
        vehicle,
        name: 'Fall trip',
        coverImage: 'https://img/a.jpg',
      },
      { new: true, upsert: true },
    );
  });
});

describe('TripsService.updateTrip', () => {
  test('a PUT without optional fields clears the stored ones', async () => {
    const { tripModel, service } = buildService();

    await service.updateTrip(owner, 'trip-1', 0, tripDetails);

    expect(tripModel.findOneAndUpdate).toHaveBeenCalledWith(
      {
        tripId: 'trip-1',
        ownerId: 'u1',
        deletedAt: null,
        revision: ANY_REVISION_ZERO,
      },
      {
        $set: { tripDetails, ownerName: 'Ana Wu' },
        $unset: {
          route: '',
          vehicle: '',
          feesAndTolls: '',
          name: '',
          coverImage: '',
        },
        $inc: { revision: 1 },
      },
      { new: true },
    );
  });

  test('a PUT with every field replaces them, clears nothing and never sets ownerId', async () => {
    const { tripModel, service } = buildService();
    const extras = {
      route,
      vehicle,
      feesAndTolls: 35,
      name: 'Fall trip',
      coverImage: 'https://img/a.jpg',
    };

    await service.updateTrip(owner, 'trip-1', 0, tripDetails, extras);

    expect(tripModel.findOneAndUpdate).toHaveBeenCalledWith(
      {
        tripId: 'trip-1',
        ownerId: 'u1',
        deletedAt: null,
        revision: ANY_REVISION_ZERO,
      },
      {
        $set: { tripDetails, ownerName: 'Ana Wu', ...extras },
        $inc: { revision: 1 },
      },
      { new: true },
    );
  });

  test('a PUT with only a route clears the vehicle, fees, name and cover image', async () => {
    const { tripModel, service } = buildService();

    await service.updateTrip(owner, 'trip-1', 0, tripDetails, { route });

    expect(tripModel.findOneAndUpdate).toHaveBeenCalledWith(
      {
        tripId: 'trip-1',
        ownerId: 'u1',
        deletedAt: null,
        revision: ANY_REVISION_ZERO,
      },
      {
        $set: { tripDetails, ownerName: 'Ana Wu', route },
        $unset: { vehicle: '', feesAndTolls: '', name: '', coverImage: '' },
        $inc: { revision: 1 },
      },
      { new: true },
    );
  });

  test('throws NotFoundError when no trip has that ID', async () => {
    const { tripModel, service } = buildService();
    tripModel.findOneAndUpdate.mockResolvedValue(null);
    tripModel.findOne.mockResolvedValue(null);

    await expect(
      service.updateTrip(owner, 'missing', 0, tripDetails),
    ).rejects.toThrow(NotFoundError);
  });

  test.each([
    ['another user', { ownerId: 'u2' }],
    ['no owner', {}],
  ])('throws ForbiddenError when the trip belongs to %s', async (_, stored) => {
    const { tripModel, service } = buildService();
    tripModel.findOneAndUpdate.mockResolvedValue(null);
    tripModel.findOne.mockResolvedValue(stored);

    await expect(
      service.updateTrip(owner, 'trip-1', 0, tripDetails),
    ).rejects.toThrow(ForbiddenError);
  });
});

describe('TripsService.listTrips', () => {
  test('lists only the owner’s trips, with name, cover image and vehicle label', async () => {
    const { tripModel, service } = buildService();
    tripModel.query.lean.mockResolvedValue([
      {
        tripId: 'trip-1',
        updatedAt: new Date('2026-12-05T10:00:00.000Z'),
        name: 'Fall trip',
        coverImage: 'https://img/a.jpg',
        vehicle: { label: 'Honda Odyssey' },
        tripDetails: [{ date: '2026-12-07', parkDetails: [{ parkId: 'a' }] }],
      },
    ]);

    const trips = await service.listTrips('u1', 20);

    expect(tripModel.find).toHaveBeenCalledWith(
      { ownerId: 'u1', deletedAt: null, $nor: [expect.any(Object)] },
      'tripId tripDetails.date tripDetails.parkDetails.parkId route.days.date updatedAt name coverImage vehicle.label',
    );
    expect(trips).toEqual([
      {
        tripId: 'trip-1',
        startDate: '2026-12-07',
        endDate: '2026-12-07',
        parkCount: 1,
        updatedAt: '2026-12-05T10:00:00.000Z',
        parkIds: ['a'],
        days: [{ date: '2026-12-07', parkIds: ['a'] }],
        name: 'Fall trip',
        coverImage: 'https://img/a.jpg',
        vehicleLabel: 'Honda Odyssey',
      },
    ]);
  });
});

describe('TripsService.listTrips parks', () => {
  test('lists every park in stored order, and the dated days apart, so an undated trip keeps its parks', async () => {
    const { tripModel, service } = buildService();
    tripModel.query.lean.mockResolvedValue([
      {
        tripId: 'undated',
        updatedAt: new Date('2026-12-05T10:00:00.000Z'),
        tripDetails: [{ parkDetails: [{ parkId: 'a' }, { parkId: 'b' }] }],
      },
      {
        tripId: 'mixed',
        updatedAt: new Date('2026-12-04T10:00:00.000Z'),
        tripDetails: [
          { date: '2026-12-09', parkDetails: [{ parkId: 'c' }] },
          { parkDetails: [{ parkId: 'd' }] },
        ],
      },
    ]);

    const trips = await service.listTrips('u1', 20);

    expect(
      trips.map(({ tripId, parkIds, days }) => ({ tripId, parkIds, days })),
    ).toEqual([
      { tripId: 'undated', parkIds: ['a', 'b'], days: [] },
      {
        tripId: 'mixed',
        parkIds: ['c', 'd'],
        days: [{ date: '2026-12-09', parkIds: ['c'] }],
      },
    ]);
  });
});

describe('TripsService.recentStartPlaceIds', () => {
  test('returns the owner’s distinct start place ids, newest trip first, up to the limit', async () => {
    const { tripModel, service } = buildService();
    tripModel.query.lean.mockResolvedValue([
      { route: { startPlaceId: 'A' } },
      { route: { startPlaceId: 'B' } },
      { route: { startPlaceId: 'A' } },
      { route: { startPlaceId: 'C' } },
    ]);

    const ids = await service.recentStartPlaceIds('u1', 2);

    expect(ids).toEqual(['A', 'B']);
    expect(tripModel.find).toHaveBeenCalledWith(
      {
        ownerId: 'u1',
        deletedAt: null,
        'route.startPlaceId': { $type: 'string' },
      },
      'route.startPlaceId',
    );
    expect(tripModel.query.sort).toHaveBeenCalledWith({ updatedAt: -1 });
  });
});

describe('TripsService.listTrips end date', () => {
  const parkDay = (date: string) => ({ date, parkDetails: [{ parkId: 'a' }] });
  const stored = (
    tripDetails: unknown[],
    route: { days: { date: string }[] } | undefined,
  ) => ({
    tripId: 'trip-1',
    updatedAt: new Date('2026-12-05T10:00:00.000Z'),
    tripDetails,
    route,
  });

  test.each([
    [
      'ends a round trip on the drive-home day',
      [parkDay('2026-12-07'), parkDay('2026-12-08')],
      {
        days: [
          { date: '2026-12-07' },
          { date: '2026-12-08' },
          { date: '2026-12-09' },
        ],
      },
      '2026-12-09',
    ],
    [
      'keeps a one-way trip that arrives on its last park day',
      [parkDay('2026-12-07'), parkDay('2026-12-08')],
      { days: [{ date: '2026-12-07' }, { date: '2026-12-08' }] },
      '2026-12-08',
    ],
    [
      'keeps a trip with no stored route',
      [parkDay('2026-12-07')],
      undefined,
      '2026-12-07',
    ],
  ])('%s', async (_, tripDetails, route, endDate) => {
    const { tripModel, service } = buildService();
    tripModel.query.lean.mockResolvedValue([stored(tripDetails, route)]);

    const [trip] = await service.listTrips('u1', 20);

    expect(trip).toMatchObject({ startDate: '2026-12-07', endDate });
  });
});

describe('TripsService.listTrips for a trip with no dates', () => {
  test('counts its parks and gives no start or end date', async () => {
    const { tripModel, service } = buildService();
    tripModel.query.lean.mockResolvedValue([
      {
        tripId: 'trip-1',
        updatedAt: new Date('2026-12-05T10:00:00.000Z'),
        tripDetails: [{ parkDetails: [{ parkId: 'a' }, { parkId: 'b' }] }],
      },
    ]);

    const [trip] = await service.listTrips('u1', 20);

    expect(trip).toMatchObject({ startDate: '', endDate: '', parkCount: 2 });
  });
});

describe('TripsService.getTripById', () => {
  const stored = {
    tripId: 'trip-1',
    tripDetails,
    route,
    ownerId: 'u1',
    ownerName: 'Ana Wu',
    name: 'Fall trip',
    createdAt: new Date('2026-12-01T00:00:00.000Z'),
    updatedAt: new Date('2026-12-02T00:00:00.000Z'),
  };

  test.each([
    ['the owner', 'u1', true],
    ['another user', 'u2', false],
  ])(
    'for %s sets isOwner and names the owner',
    async (_, viewerId, isOwner) => {
      const { tripModel, service } = buildService();
      tripModel.findOne.mockResolvedValue(stored);

      const trip = await service.getTripById('trip-1', viewerId);

      expect(trip).toEqual({
        tripId: 'trip-1',
        tripDetails,
        route,
        name: 'Fall trip',
        ownerName: 'Ana Wu',
        isOwner,
        revision: 0,
        createdAt: stored.createdAt,
        updatedAt: stored.updatedAt,
      });
    },
  );

  test('a trip without an owner is nobody’s', async () => {
    const { tripModel, service } = buildService();
    const unassigned = { ...stored, ownerId: undefined };
    tripModel.findOne.mockResolvedValue(unassigned);

    expect(await service.getTripById('trip-1', 'u1')).toMatchObject({
      isOwner: false,
    });
  });

  test('returns null when no trip has that ID', async () => {
    const { service } = buildService();

    expect(await service.getTripById('missing', 'u1')).toBeNull();
  });
});

describe('TripsService failures', () => {
  const failure = new UpstreamUnavailableError('mongo is down');

  test.each([
    [
      'createTrip',
      (s: TripsService, m: ReturnType<typeof buildService>['tripModel']) => {
        m.findOneAndUpdate.mockRejectedValue(failure);
        return s.createTrip(owner, [] as never);
      },
    ],
    [
      'updateTrip',
      (s: TripsService, m: ReturnType<typeof buildService>['tripModel']) => {
        m.findOneAndUpdate.mockRejectedValue(failure);
        return s.updateTrip(owner, 'trip-1', 0, tripDetails);
      },
    ],
    [
      'updateTrip lookup',
      (s: TripsService, m: ReturnType<typeof buildService>['tripModel']) => {
        m.findOneAndUpdate.mockResolvedValue(null);
        m.findOne.mockRejectedValue(failure);
        return s.updateTrip(owner, 'trip-1', 0, tripDetails);
      },
    ],
    [
      'listTrips',
      (s: TripsService, m: ReturnType<typeof buildService>['tripModel']) => {
        m.query.lean.mockRejectedValue(failure);
        return s.listTrips('u1', 10);
      },
    ],
    [
      'getTripById',
      (s: TripsService, m: ReturnType<typeof buildService>['tripModel']) => {
        m.findOne.mockRejectedValue(failure);
        return s.getTripById('trip-1', 'u1');
      },
    ],
  ])('%s lets the model error through unchanged', async (_, call) => {
    const { tripModel, service } = buildService();

    await expect(call(service, tripModel)).rejects.toBe(failure);
  });
});
