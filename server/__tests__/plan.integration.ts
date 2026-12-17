import request from 'supertest';
import type { Express } from 'express';
import { GeocodeController } from '../src/controllers/geocodeController.js';
import { PlanController } from '../src/controllers/planController.js';
import { TripsController } from '../src/controllers/tripsController.js';
import { Trip } from '../src/models/tripModel.js';
import { createPlanRouter } from '../src/routes/planRouter.js';
import { GeocodingUnavailableError } from '../src/services/geocodingService.js';
import type { GeocodingService } from '../src/services/geocodingService.js';
import { NotFoundError } from '../src/errors.js';
import { RoutingUnavailableError } from '../src/services/routingService.js';
import type { RoutingService } from '../src/services/routingService.js';
import { jest } from '@jest/globals';
import { buildTestApp } from './support/buildTestApp.js';
import {
  fakeForecastService,
  fakeParksService,
  fakeTripsService,
  silentLogger,
  tripsRouterFor,
} from './support/stubs.js';

let app: Express;
let routing: {
  optimize: jest.Mock<RoutingService['optimize']>;
  directions: jest.Mock<RoutingService['directions']>;
};
let geocoding: {
  search: jest.Mock<GeocodingService['search']>;
  resolve: jest.Mock<GeocodingService['resolve']>;
  reverse: jest.Mock<GeocodingService['reverse']>;
  findPlaceId: jest.Mock<GeocodingService['findPlaceId']>;
};
let parks: ReturnType<typeof fakeParksService>;
let forecast: ReturnType<typeof fakeForecastService>;
let trips: ReturnType<typeof fakeTripsService>;

beforeEach(() => {
  routing = {
    optimize: jest.fn<RoutingService['optimize']>(),
    directions: jest.fn<RoutingService['directions']>(),
  };
  geocoding = {
    search: jest.fn<GeocodingService['search']>(),
    resolve: jest.fn<GeocodingService['resolve']>(),
    reverse: jest.fn<GeocodingService['reverse']>(),
    findPlaceId: jest.fn<GeocodingService['findPlaceId']>(),
  };
  parks = fakeParksService();
  forecast = fakeForecastService();
  trips = fakeTripsService();
  app = buildTestApp({
    plan: createPlanRouter(
      new PlanController({
        routingService: routing,
        parksService: parks,
        geocodingService: geocoding,
      }),
      new GeocodeController(geocoding),
    ),
    trips: tripsRouterFor(
      new TripsController(trips, parks, forecast, 4, silentLogger),
    ),
  });
});

const start = {
  placeId: 'place-denver',
  label: 'Denver, CO',
  lat: 39.74,
  lon: -104.99,
};
const end = {
  placeId: 'place-moab',
  label: 'Moab, UT',
  lat: 38.57,
  lon: -109.55,
};
const hour = { durationSec: 3600, distanceM: 100_000 };
const geometry: [number, number][] = [
  [-104.99, 39.74],
  [-105.5, 40.3],
];
const parkDocs = [
  {
    parkId: 'romo',
    name: 'Rocky Mountain',
    geolocation: { latitude: 40.34, longitude: -105.68 },
  },
  {
    parkId: 'grsa',
    name: 'Great Sand Dunes',
    geolocation: { latitude: 37.79, longitude: -105.59 },
  },
];
const parkPlace = (index: number) => ({
  lat: parkDocs[index]!.geolocation.latitude,
  lon: parkDocs[index]!.geolocation.longitude,
});
const validPlan = {
  start,
  roundTrip: true,
  parkIds: ['romo', 'grsa'],
  startDate: '2026-12-30',
  maxDriveHours: 6,
};

const stubParks = (docs: unknown[] = parkDocs) =>
  parks.getParksByIds.mockResolvedValue(docs as never);

describe('POST /api/plan', () => {
  test('POST /api/plan returns route, dated parkSelections and daysNeeded', async () => {
    stubParks();
    const optimize = routing.optimize.mockResolvedValue({
      order: [0, 2, 1],
      legs: [hour, hour, hour],
      geometry,
    });

    const response = await request(app).post('/api/plan').send(validPlan);

    expect(response.status).toBe(200);
    expect(optimize).toHaveBeenCalledWith([start, parkPlace(0), parkPlace(1)], {
      roundTrip: true,
    });
    expect(response.body).toEqual({
      success: true,
      data: {
        route: {
          start,
          end: start,
          roundTrip: true,
          maxDriveHours: 6,
          days: [
            {
              date: '2026-12-30',
              parkIds: ['grsa', 'romo'],
              driveMinutes: 180,
              distanceMiles: 186.4,
              longDrive: false,
            },
          ],
          geometry,
        },
        parkSelections: [
          { parkId: 'grsa', visitDate: '2026-12-30' },
          { parkId: 'romo', visitDate: '2026-12-30' },
        ],
        daysNeeded: 1,
      },
    });
  });

  test('POST /api/plan with keepOrder routes the parks in the given order with one directions call', async () => {
    stubParks();
    routing.directions.mockResolvedValue({
      legs: [hour, hour, hour],
      geometry,
    });

    const response = await request(app)
      .post('/api/plan')
      .send({ ...validPlan, keepOrder: true });

    expect(response.status).toBe(200);
    expect(routing.optimize).not.toHaveBeenCalled();
    expect(routing.directions).toHaveBeenCalledTimes(1);
    expect(routing.directions).toHaveBeenCalledWith([
      start,
      parkPlace(0),
      parkPlace(1),
      start,
    ]);
    expect(response.body.data.parkSelections).toEqual([
      { parkId: 'romo', visitDate: '2026-12-30' },
      { parkId: 'grsa', visitDate: '2026-12-30' },
    ]);
  });

  test.each([
    [
      'by its Google place when one is found',
      async () => 'place-romo',
      { placeId: 'place-romo' },
    ],
    ['by its coordinates when none is found', async () => undefined, null],
    [
      'by its coordinates when the lookup fails',
      async () => {
        throw new GeocodingUnavailableError('Google Places request failed');
      },
      null,
    ],
  ])('POST /api/plan routes a park %s', async (_case, lookup, expected) => {
    stubParks([parkDocs[0]]);
    geocoding.findPlaceId.mockImplementation(lookup);
    const optimize = routing.optimize.mockResolvedValue({
      order: [0, 1],
      legs: [hour, hour],
      geometry,
    });

    const response = await request(app)
      .post('/api/plan')
      .send({ ...validPlan, parkIds: ['romo'] });

    expect(response.status).toBe(200);
    expect(geocoding.findPlaceId).toHaveBeenCalledWith(
      'Rocky Mountain',
      parkPlace(0),
    );
    expect(optimize).toHaveBeenCalledWith([start, expected ?? parkPlace(0)], {
      roundTrip: true,
    });
  });

  test('POST /api/plan one-way ends at the end place, keeps it out of the parks, and spills to the next day', async () => {
    stubParks();
    const optimize = routing.optimize.mockResolvedValue({
      order: [0, 1, 2, 3],
      legs: [
        { durationSec: 2 * 3600, distanceM: 150_000 },
        { durationSec: 2 * 3600, distanceM: 150_000 },
        { durationSec: 1800, distanceM: 50_000 },
      ],
      geometry,
    });

    const response = await request(app)
      .post('/api/plan')
      .send({ ...validPlan, roundTrip: false, end, maxDriveHours: 3 });

    expect(response.status).toBe(200);
    expect(optimize).toHaveBeenCalledWith(
      [start, parkPlace(0), parkPlace(1), end],
      { roundTrip: false },
    );
    expect(response.body.data.route.end).toEqual(end);
    expect(response.body.data.parkSelections).toEqual([
      { parkId: 'romo', visitDate: '2026-12-30' },
      { parkId: 'grsa', visitDate: '2026-12-31' },
    ]);
    expect(response.body.data.daysNeeded).toBe(2);
  });

  test.each([
    ['an empty parkIds', { parkIds: [] }],
    ['a missing start', { start: undefined }],
    ['maxDriveHours 0', { maxDriveHours: 0 }],
    ['maxDriveHours 13', { maxDriveHours: 13 }],
    ['a missing startDate', { startDate: undefined }],
    ['a startDate that is not a date', { startDate: '2026-02-30' }],
    ['a startDate with month 13', { startDate: '2026-13-45' }],
    ['a non-boolean roundTrip', { roundTrip: 'yes' }],
    ['a duplicate park', { parkIds: ['romo', 'romo'] }],
    ['a start with no placeId', { start: { ...start, placeId: undefined } }],
    [
      '26 parks',
      { parkIds: Array.from({ length: 26 }, (_, index) => `park-${index}`) },
    ],
  ])('POST /api/plan rejects %s with 400', async (_, override) => {
    const optimize = routing.optimize;

    const response = await request(app)
      .post('/api/plan')
      .send({ ...validPlan, ...override });

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
    expect(optimize).not.toHaveBeenCalled();
  });

  test('POST /api/plan one-way requires end, else 400', async () => {
    const response = await request(app)
      .post('/api/plan')
      .send({ ...validPlan, roundTrip: false });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe('end is required for a one-way trip');
  });

  test('POST /api/plan returns 400 naming parks that are not in the database', async () => {
    stubParks([parkDocs[0]]);

    const response = await request(app).post('/api/plan').send(validPlan);

    expect(response.status).toBe(400);
    expect(response.body.message).toBe('Unknown parks: grsa');
  });

  test('POST /api/plan returns 503 when routing throws RoutingUnavailableError', async () => {
    stubParks();
    routing.optimize.mockRejectedValue(
      new RoutingUnavailableError('Google Routes answered HTTP 429'),
    );

    const response = await request(app).post('/api/plan').send(validPlan);

    expect(response.status).toBe(503);
    expect(response.body).toEqual({
      success: false,
      message: 'Service unavailable',
      details: 'Routing unavailable: Google Routes answered HTTP 429',
    });
  });

  test('POST /api/plan returns 503 when routing visits one park twice', async () => {
    stubParks();
    routing.optimize.mockResolvedValue({
      order: [0, 1, 1],
      legs: [hour, hour, hour],
      geometry,
    });

    const response = await request(app).post('/api/plan').send(validPlan);

    expect(response.status).toBe(503);
  });

  test('POST /api/plan returns 503 when routing returns the wrong number of legs', async () => {
    stubParks();
    routing.optimize.mockResolvedValue({
      order: [0, 1, 2],
      legs: [hour],
      geometry,
    });

    const response = await request(app).post('/api/plan').send(validPlan);

    expect(response.status).toBe(503);
  });
});

describe('trips with route and vehicle', () => {
  const route = {
    startPlaceId: start.placeId,
    endPlaceId: start.placeId,
    roundTrip: true,
    maxDriveHours: 6,
    days: [{ date: '2026-12-30', parkIds: ['romo'] }],
  };
  const vehicle = {
    vehicleId: 48904,
    label: '2025 Toyota Sienna 2WD',
    mpg: 36,
    fuelType: 'Regular Gasoline',
    passengers: 7,
    pricePerGallon: 3.1,
  };
  const parkSelections = [{ parkId: 'romo', visitDate: '2026-12-30' }];

  const stubTripBuild = () => {
    stubParks([parkDocs[0]]);
    forecast.getForecastByParkId.mockRejectedValue(new Error('NWS down'));
  };

  test('POST /api/trips with route and vehicle stores both and GET returns them', async () => {
    stubTripBuild();
    const createTrip = trips.createTrip.mockResolvedValue({ tripId: 'trip-1' });
    trips.getTripById.mockResolvedValue({
      tripId: 'trip-1',
      tripDetails: [],
      route,
      vehicle,
    } as never);

    const created = await request(app)
      .post('/api/trips')
      .send({ parkSelections, route, vehicle });
    const fetched = await request(app).get('/api/trips/trip-1');

    expect(created.status).toBe(201);
    expect(createTrip.mock.calls[0]?.[2]).toEqual({ route, vehicle });
    expect(fetched.body.data.route).toEqual(route);
    expect(fetched.body.data.vehicle).toEqual(vehicle);
  });

  test('PUT /api/trips/:tripId stores route and vehicle', async () => {
    stubTripBuild();
    const updateTrip = trips.updateTrip.mockResolvedValue({
      tripId: 'trip-1',
      revision: 1,
    });

    const response = await request(app)
      .put('/api/trips/trip-1')
      .send({ parkSelections, route, vehicle, revision: 0 });

    expect(response.status).toBe(200);
    expect(updateTrip.mock.calls[0]?.[4]).toEqual({ route, vehicle });
  });

  test('POST /api/trips stores only the five route fields and drops geometry and labels', async () => {
    stubTripBuild();
    const createTrip = trips.createTrip.mockResolvedValue({ tripId: 'trip-1' });
    const liveRoute = {
      ...route,
      start,
      end: start,
      geometry,
      days: [
        {
          ...route.days[0],
          driveMinutes: 60,
          distanceMiles: 62.1,
          longDrive: false,
        },
      ],
      driveMinutes: 60,
      longDrive: false,
    };

    const response = await request(app)
      .post('/api/trips')
      .send({ parkSelections, route: liveRoute });

    expect(response.status).toBe(201);
    expect(createTrip.mock.calls[0]?.[2]).toEqual({ route });
  });

  test('PUT /api/trips/:tripId rejects a round trip whose end differs from its start with 400', async () => {
    const updateTrip = trips.updateTrip;

    const response = await request(app)
      .put('/api/trips/trip-1')
      .send({ parkSelections, route: { ...route, endPlaceId: 'elsewhere' } });

    expect(response.status).toBe(400);
    expect(updateTrip).not.toHaveBeenCalled();
  });

  test('POST /api/trips without route and vehicle passes no extras', async () => {
    stubTripBuild();
    const createTrip = trips.createTrip.mockResolvedValue({ tripId: 'trip-1' });

    await request(app).post('/api/trips').send({ parkSelections });

    expect(createTrip.mock.calls[0]?.[2]).toEqual({});
  });

  test.each([
    ['mpg 0', { mpg: 0 }],
    ['mpg 151', { mpg: 151 }],
    ['passengers 20', { passengers: 20 }],
    ['passengers 0', { passengers: 0 }],
    ['a fractional vehicleId', { vehicleId: 1.5 }],
    ['a negative price', { pricePerGallon: -1 }],
    ['a price of 21', { pricePerGallon: 21 }],
  ])('POST /api/trips rejects %s with 400', async (_, override) => {
    const createTrip = trips.createTrip;

    const response = await request(app)
      .post('/api/trips')
      .send({ parkSelections, vehicle: { ...vehicle, ...override } });

    expect(response.status).toBe(400);
    expect(createTrip).not.toHaveBeenCalled();
  });

  test('POST /api/trips rejects a route that is not an object with 400', async () => {
    const response = await request(app)
      .post('/api/trips')
      .send({ parkSelections, route: 'north' });

    expect(response.status).toBe(400);
  });
});

const SESSION_TOKEN = '3f1c1d0e-8a57-4d5e-9d0b-2f3c4b5a6d7e'; // gitleaks:allow
const denver = start;
const suggestion = { placeId: denver.placeId, label: denver.label };

describe('geocode endpoints', () => {
  test('GET /api/geocode requires q of at least 3 characters', async () => {
    const search = geocoding.search;

    const response = await request(app)
      .get('/api/geocode')
      .query({ q: 'zi', sessionToken: SESSION_TOKEN });

    expect(response.status).toBe(400);
    expect(search).not.toHaveBeenCalled();
  });

  test.each([
    ['no sessionToken', {}],
    ['a sessionToken that is not a uuid', { sessionToken: 'abc' }],
    [
      'a uuid that is not version 4',
      { sessionToken: '6ba7b810-9dad-11d1-80b4-00c04fd430c8' }, // gitleaks:allow
    ],
  ])('GET /api/geocode rejects %s with 400', async (_, query) => {
    const response = await request(app)
      .get('/api/geocode')
      .query({ q: 'zion', ...query });

    expect(response.status).toBe(400);
    expect(geocoding.search).not.toHaveBeenCalled();
  });

  test('GET /api/geocode returns suggestions', async () => {
    geocoding.search.mockResolvedValue([suggestion]);

    const response = await request(app)
      .get('/api/geocode')
      .query({ q: 'zion', sessionToken: SESSION_TOKEN });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      success: true,
      data: { suggestions: [suggestion] },
    });
    expect(geocoding.search).toHaveBeenCalledWith('zion', SESSION_TOKEN);
  });

  test('GET /api/geocode returns 503 when geocoding is unavailable', async () => {
    geocoding.search.mockRejectedValue(
      new GeocodingUnavailableError('Google Places answered HTTP 429'),
    );

    const response = await request(app)
      .get('/api/geocode')
      .query({ q: 'zion', sessionToken: SESSION_TOKEN });

    expect(response.status).toBe(503);
  });

  test('GET /api/geocode/place requires placeId', async () => {
    const response = await request(app)
      .get('/api/geocode/place')
      .query({ sessionToken: SESSION_TOKEN });

    expect(response.status).toBe(400);
    expect(geocoding.resolve).not.toHaveBeenCalled();
  });

  test('GET /api/geocode/place rejects a sessionToken that is not a uuid v4', async () => {
    const response = await request(app)
      .get('/api/geocode/place')
      .query({ placeId: 'ChIJabc', sessionToken: 'abc' });

    expect(response.status).toBe(400);
    expect(geocoding.resolve).not.toHaveBeenCalled();
  });

  test('GET /api/geocode/place returns the place', async () => {
    geocoding.resolve.mockResolvedValue(denver);

    const response = await request(app)
      .get('/api/geocode/place')
      .query({ placeId: 'ChIJdenver', sessionToken: SESSION_TOKEN });

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual({ place: denver });
    expect(geocoding.resolve).toHaveBeenCalledWith('ChIJdenver', SESSION_TOKEN);
  });

  test('GET /api/geocode/place resolves without a sessionToken', async () => {
    geocoding.resolve.mockResolvedValue(denver);

    const response = await request(app)
      .get('/api/geocode/place')
      .query({ placeId: 'ChIJdenver' });

    expect(response.status).toBe(200);
    expect(geocoding.resolve).toHaveBeenCalledWith('ChIJdenver', undefined);
  });

  test('GET /api/geocode/place returns 404 for an unknown place', async () => {
    geocoding.resolve.mockRejectedValue(new NotFoundError('Place'));

    const response = await request(app)
      .get('/api/geocode/place')
      .query({ placeId: 'nope' });

    expect(response.status).toBe(404);
  });

  test('GET /api/geocode/place returns 503 when geocoding is unavailable', async () => {
    geocoding.resolve.mockRejectedValue(
      new GeocodingUnavailableError('Google Places answered HTTP 403'),
    );

    const response = await request(app)
      .get('/api/geocode/place')
      .query({ placeId: 'ChIJabc' });

    expect(response.status).toBe(503);
  });

  test('GET /api/geocode/reverse returns the place', async () => {
    const reverse = geocoding.reverse.mockResolvedValue(denver);

    const response = await request(app)
      .get('/api/geocode/reverse')
      .query({ lat: '39.74', lon: '-104.99' });

    expect(response.status).toBe(200);
    expect(reverse).toHaveBeenCalledWith(39.74, -104.99);
    expect(response.body.data).toEqual({ place: denver });
  });

  test.each([
    ['missing lon', { lat: '39' }],
    ['lat out of range', { lat: '91', lon: '0' }],
    ['non-numeric lon', { lat: '39', lon: 'west' }],
  ])('GET /api/geocode/reverse rejects %s with 400', async (_, query) => {
    const response = await request(app)
      .get('/api/geocode/reverse')
      .query(query);

    expect(response.status).toBe(400);
  });
});

describe('Trip schema route', () => {
  test.each([
    'route.geometry',
    'route.start',
    'route.end',
    'route.days.driveMinutes',
  ])('has no %s path', (path) => {
    expect(Trip.schema.path(path)).toBeUndefined();
  });

  test.each(['route.startPlaceId', 'route.endPlaceId', 'route.days'])(
    'has a %s path',
    (path) => {
      expect(Trip.schema.path(path)).toBeDefined();
    },
  );
});
