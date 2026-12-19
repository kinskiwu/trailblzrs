import { jest } from '@jest/globals';
import type { GeocodingService } from '../src/services/geocodingService.js';
import type { ParksService } from '../src/services/parksService.js';
import {
  RoutingUnavailableError,
  type RoutingService,
} from '../src/services/routingService.js';
import { TripRouteService } from '../src/services/tripRouteService.js';
import type { TripsService } from '../src/services/tripsService.js';
import type { Place, StoredRoute } from '../src/types.js';
import { NotFoundError } from '../src/errors.js';

const VIEWER_ID = 'u2';

const placeAt = (placeId: string, lat: number): Place => ({
  placeId,
  label: `${placeId} street`,
  lat,
  lon: -100,
});

const park = (parkId: string, latitude: number) => ({
  parkId,
  name: `Park ${parkId}`,
  geolocation: { latitude, longitude: -110 },
});

const leg = (minutes: number) => ({
  durationSec: minutes * 60,
  distanceM: 16093.44,
});

const roundTrip: StoredRoute = {
  startPlaceId: 'S',
  endPlaceId: 'S',
  roundTrip: true,
  maxDriveHours: 6,
  days: [
    { date: '2026-12-06', parkIds: ['A'] },
    { date: '2026-12-07', parkIds: ['B'] },
  ],
};

const geometry: [number, number][] = [
  [-100, 1],
  [-110, 2],
];

const buildService = (stored: unknown = { route: roundTrip }) => {
  const tripsService = {
    getTripById: jest.fn<TripsService['getTripById']>(
      async () => stored as never,
    ),
  };
  const parksService = {
    getParksByIds: jest.fn<ParksService['getParksByIds']>(
      async () => [park('A', 10), park('B', 20)] as never,
    ),
  };
  const routingService = {
    directions: jest.fn<RoutingService['directions']>(async () => ({
      legs: [leg(10), leg(20), leg(30)],
      geometry,
    })),
  };
  const geocodingService = {
    resolve: jest.fn<GeocodingService['resolve']>(async (placeId) =>
      placeAt(placeId, 1),
    ),
    findPlaceId: jest.fn<GeocodingService['findPlaceId']>(
      async () => undefined,
    ),
  };
  const service = new TripRouteService(
    tripsService,
    parksService,
    routingService,
    geocodingService,
  );
  return {
    service,
    tripsService,
    parksService,
    routingService,
    geocodingService,
  };
};

describe('getTripRoute', () => {
  test('looks the trip up as the viewer, owner or not', async () => {
    const { service, tripsService } = buildService();

    await service.getTripRoute('abc', VIEWER_ID);

    expect(tripsService.getTripById).toHaveBeenCalledWith('abc', VIEWER_ID);
  });

  test('routes a saved park by its Google place when one is found', async () => {
    const { service, routingService, geocodingService } = buildService();
    geocodingService.findPlaceId.mockImplementation(async (name) =>
      name === 'Park A' ? 'place-A' : undefined,
    );

    await service.getTripRoute('abc', VIEWER_ID);

    expect(geocodingService.findPlaceId).toHaveBeenCalledWith('Park A', {
      lat: 10,
      lon: -110,
    });
    expect(routingService.directions).toHaveBeenCalledWith([
      { placeId: 'S' },
      { placeId: 'place-A' },
      { lat: 20, lon: -110 },
      { placeId: 'S' },
    ]);
  });

  test('routes the stored visit order and resolves the start once', async () => {
    const { service, routingService, geocodingService } = buildService();

    const route = await service.getTripRoute('abc', VIEWER_ID);

    expect(routingService.directions).toHaveBeenCalledWith([
      { placeId: 'S' },
      { lat: 10, lon: -110 },
      { lat: 20, lon: -110 },
      { placeId: 'S' },
    ]);
    expect(geocodingService.resolve).toHaveBeenCalledTimes(1);
    expect(geocodingService.resolve).toHaveBeenCalledWith('S');
    expect(route).toEqual({
      start: placeAt('S', 1),
      end: placeAt('S', 1),
      roundTrip: true,
      maxDriveHours: 6,
      days: [
        {
          date: '2026-12-06',
          parkIds: ['A'],
          driveMinutes: 10,
          distanceMiles: 10,
          longDrive: false,
        },
        {
          date: '2026-12-07',
          parkIds: ['B'],
          driveMinutes: 50,
          distanceMiles: 20,
          longDrive: false,
        },
      ],
      legs: [
        { driveMinutes: 10, distanceMiles: 10 },
        { driveMinutes: 20, distanceMiles: 10 },
        { driveMinutes: 30, distanceMiles: 10 },
      ],
      finalLeg: { driveMinutes: 30, distanceMiles: 10 },
      geometry,
    });
  });

  test('a one-way trip ends at its own place and resolves both IDs', async () => {
    const { service, routingService, geocodingService } = buildService({
      route: { ...roundTrip, roundTrip: false, endPlaceId: 'E' },
    });

    const route = await service.getTripRoute('abc', VIEWER_ID);

    expect(routingService.directions).toHaveBeenCalledWith([
      { placeId: 'S' },
      { lat: 10, lon: -110 },
      { lat: 20, lon: -110 },
      { placeId: 'E' },
    ]);
    expect(geocodingService.resolve).toHaveBeenCalledWith('S');
    expect(geocodingService.resolve).toHaveBeenCalledWith('E');
    expect(route.end.placeId).toBe('E');
  });

  test('a missing trip is a Trip not found', async () => {
    const { service } = buildService(null);

    await expect(service.getTripRoute('abc', VIEWER_ID)).rejects.toEqual(
      new NotFoundError('Trip'),
    );
  });

  test.each([
    ['no route', {}],
    [
      'a route saved before the migration',
      { route: { start: { label: 'Old' }, end: {}, geometry: [] } },
    ],
  ])('%s is a Route not found', async (_name, stored) => {
    const { service, routingService } = buildService(stored);

    await expect(service.getTripRoute('abc', VIEWER_ID)).rejects.toEqual(
      new NotFoundError('Route'),
    );
    expect(routingService.directions).not.toHaveBeenCalled();
  });

  test('a stored park missing from the database is a Park not found', async () => {
    const { service, parksService } = buildService();
    parksService.getParksByIds.mockResolvedValue([park('A', 10)] as never);

    await expect(service.getTripRoute('abc', VIEWER_ID)).rejects.toEqual(
      new NotFoundError('Park'),
    );
  });

  test('a stored park without coordinates is a Park not found', async () => {
    const { service, parksService } = buildService();
    parksService.getParksByIds.mockResolvedValue([
      park('A', 10),
      { parkId: 'B' },
    ] as never);

    await expect(service.getTripRoute('abc', VIEWER_ID)).rejects.toEqual(
      new NotFoundError('Park'),
    );
  });

  test('a legs count other than parks plus one is a routing failure', async () => {
    const { service, routingService } = buildService();
    routingService.directions.mockResolvedValue({
      legs: [leg(10), leg(20)],
      geometry,
    });

    await expect(service.getTripRoute('abc', VIEWER_ID)).rejects.toBeInstanceOf(
      RoutingUnavailableError,
    );
  });
});
