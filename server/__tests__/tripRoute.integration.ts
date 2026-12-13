import { jest } from '@jest/globals';
import request from 'supertest';
import { TripsController } from '../src/controllers/tripsController.js';
import { TripRouteController } from '../src/controllers/tripRouteController.js';
import type { GeocodingService } from '../src/services/geocodingService.js';
import type { ParksService } from '../src/services/parksService.js';
import {
  RoutingUnavailableError,
  type RoutingService,
} from '../src/services/routingService.js';
import { TripRouteService } from '../src/services/tripRouteService.js';
import type { TripsService } from '../src/services/tripsService.js';
import { buildTestApp } from './support/buildTestApp.js';
import {
  fakeForecastService,
  fakeParksService,
  fakeTripsService,
  silentLogger,
  tripsRouterFor,
} from './support/stubs.js';

const TEST_KEY = 'test-key';

const storedTrip = {
  route: {
    startPlaceId: 'S',
    endPlaceId: 'S',
    roundTrip: true,
    maxDriveHours: 6,
    days: [{ date: '2026-12-06', parkIds: ['A'] }],
  },
};

const getTripById = jest.fn<TripsService['getTripById']>();

const buildApp = ({
  trip = storedTrip as unknown,
  directions = async () => ({
    legs: [
      { durationSec: 600, distanceM: 1000 },
      { durationSec: 600, distanceM: 1000 },
    ],
    geometry: [[-100, 1]] as [number, number][],
  }),
}: {
  trip?: unknown;
  directions?: RoutingService['directions'];
} = {}) => {
  const service = new TripRouteService(
    { getTripById: getTripById.mockImplementation(async () => trip as never) },
    {
      getParksByIds: jest.fn<ParksService['getParksByIds']>(
        async () =>
          [
            { parkId: 'A', geolocation: { latitude: 1, longitude: 2 } },
          ] as never,
      ),
    },
    { directions: jest.fn(directions) },
    {
      resolve: jest.fn<GeocodingService['resolve']>(async (placeId) => ({
        placeId,
        label: 'Start',
        lat: 1,
        lon: 2,
      })),
      findPlaceId: jest.fn<GeocodingService['findPlaceId']>(
        async () => undefined,
      ),
    },
  );
  return buildTestApp({
    trips: tripsRouterFor(
      new TripsController(
        fakeTripsService(),
        fakeParksService(),
        fakeForecastService(),
        4,
        silentLogger,
      ),
      new TripRouteController(service),
    ),
  });
};

describe('GET /api/trips/:tripId/route', () => {
  test('any signed-in user reads the route, and the trip lookup gets their ID', async () => {
    const res = await request(buildApp()).get('/api/trips/abc/route');

    expect(res.status).toBe(200);
    expect(getTripById).toHaveBeenCalledWith('abc', 'test-user');
  });

  test('rebuilds the route and forbids caching it', async () => {
    const res = await request(buildApp()).get('/api/trips/abc/route');

    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.body.success).toBe(true);
    expect(res.body.data.route).toMatchObject({
      roundTrip: true,
      maxDriveHours: 6,
      start: { placeId: 'S' },
      days: [{ parkIds: ['A'], driveMinutes: 20 }],
    });
  });

  test('an unknown trip is 404', async () => {
    const res = await request(buildApp({ trip: null })).get(
      '/api/trips/abc/route',
    );

    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });

  test('a routing failure is 503 and the body holds no key', async () => {
    const app = buildApp({
      directions: async () => {
        throw new RoutingUnavailableError('Google Routes answered HTTP 429');
      },
    });

    const res = await request(app).get('/api/trips/abc/route');

    expect(res.status).toBe(503);
    expect(res.body.success).toBe(false);
    expect(res.text).not.toContain(TEST_KEY);
  });
});
