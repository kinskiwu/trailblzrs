import request from 'supertest';
import express from 'express';
import { jest } from '@jest/globals';
import type { Router } from 'express';

let planRouter: Router;
let tripsRouter: Router;
let RoutingService: typeof import('../src/services/routingService.js').RoutingService;
let RoutingUnavailableError: typeof import('../src/services/routingService.js').RoutingUnavailableError;
let GeocodingService: typeof import('../src/services/geocodingService.js').GeocodingService;
let GeocodingUnavailableError: typeof import('../src/services/geocodingService.js').GeocodingUnavailableError;
let ParksService: typeof import('../src/services/parksService.js').ParksService;
let ForecastService: typeof import('../src/services/forecastService.js').ForecastService;
let TripsService: typeof import('../src/services/tripsService.js').TripsService;

const app = express();

beforeAll(async () => {
  planRouter = (await import('../src/routes/planRouter.js')).default;
  tripsRouter = (await import('../src/routes/tripsRouter.js')).default;
  const routing = await import('../src/services/routingService.js');
  RoutingService = routing.RoutingService;
  RoutingUnavailableError = routing.RoutingUnavailableError;
  const geocoding = await import('../src/services/geocodingService.js');
  GeocodingService = geocoding.GeocodingService;
  GeocodingUnavailableError = geocoding.GeocodingUnavailableError;
  ParksService = (await import('../src/services/parksService.js')).ParksService;
  ForecastService = (await import('../src/services/forecastService.js'))
    .ForecastService;
  TripsService = (await import('../src/services/tripsService.js')).TripsService;

  app.use(express.json());
  app.use('/api', planRouter);
  app.use('/api/trips', tripsRouter);
});

const start = { label: 'Denver, CO', lat: 39.74, lon: -104.99 };
const end = { label: 'Moab, UT', lat: 38.57, lon: -109.55 };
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
  label: parkDocs[index]!.name,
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
  jest
    .spyOn(ParksService.prototype, 'getParksByIds')
    .mockResolvedValue(docs as never);

describe('POST /api/plan', () => {
  afterEach(() => jest.restoreAllMocks());

  test('POST /api/plan returns route, dated parkSelections and daysNeeded', async () => {
    stubParks();
    const optimize = jest
      .spyOn(RoutingService.prototype, 'optimize')
      .mockResolvedValue({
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

  test('POST /api/plan one-way ends at the end place, keeps it out of the parks, and spills to the next day', async () => {
    stubParks();
    const optimize = jest
      .spyOn(RoutingService.prototype, 'optimize')
      .mockResolvedValue({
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
  ])('POST /api/plan rejects %s with 400', async (_, override) => {
    const optimize = jest.spyOn(RoutingService.prototype, 'optimize');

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

  test('POST /api/plan returns 503 "Route planning is unavailable right now. You can still pick dates by hand." when routing throws RoutingUnavailableError', async () => {
    stubParks();
    jest
      .spyOn(RoutingService.prototype, 'optimize')
      .mockRejectedValue(new RoutingUnavailableError('OSRM answered 429'));

    const response = await request(app).post('/api/plan').send(validPlan);

    expect(response.status).toBe(503);
    expect(response.body.message).toBe(
      'Route planning is unavailable right now. You can still pick dates by hand.',
    );
  });

  test('POST /api/plan returns 503 when routing visits one park twice', async () => {
    stubParks();
    jest.spyOn(RoutingService.prototype, 'optimize').mockResolvedValue({
      order: [0, 1, 1],
      legs: [hour, hour, hour],
      geometry,
    });

    const response = await request(app).post('/api/plan').send(validPlan);

    expect(response.status).toBe(503);
  });

  test('POST /api/plan returns 503 when routing returns the wrong number of legs', async () => {
    stubParks();
    jest.spyOn(RoutingService.prototype, 'optimize').mockResolvedValue({
      order: [0, 1, 2],
      legs: [hour],
      geometry,
    });

    const response = await request(app).post('/api/plan').send(validPlan);

    expect(response.status).toBe(503);
  });
});

describe('trips with route and vehicle', () => {
  afterEach(() => jest.restoreAllMocks());

  const route = {
    start,
    end: start,
    roundTrip: true,
    maxDriveHours: 6,
    days: [
      {
        date: '2026-12-30',
        parkIds: ['romo'],
        driveMinutes: 60,
        distanceMiles: 62.1,
        longDrive: false,
      },
    ],
    geometry,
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
    jest
      .spyOn(ForecastService.prototype, 'getForecastByParkId')
      .mockRejectedValue(new Error('NWS down'));
  };

  test('POST /api/trips with route and vehicle stores both and GET returns them', async () => {
    stubTripBuild();
    const createTrip = jest
      .spyOn(TripsService.prototype, 'createTrip')
      .mockResolvedValue({ tripId: 'trip-1' });
    jest.spyOn(TripsService.prototype, 'getTripById').mockResolvedValue({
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
    expect(createTrip.mock.calls[0]?.[1]).toEqual({ route, vehicle });
    expect(fetched.body.data.route).toEqual(route);
    expect(fetched.body.data.vehicle).toEqual(vehicle);
  });

  test('PUT /api/trips/:tripId stores route and vehicle', async () => {
    stubTripBuild();
    const updateTrip = jest
      .spyOn(TripsService.prototype, 'updateTrip')
      .mockResolvedValue({ tripId: 'trip-1' });

    const response = await request(app)
      .put('/api/trips/trip-1')
      .send({ parkSelections, route, vehicle });

    expect(response.status).toBe(200);
    expect(updateTrip.mock.calls[0]?.[2]).toEqual({ route, vehicle });
  });

  test('POST /api/trips without route and vehicle passes no extras', async () => {
    stubTripBuild();
    const createTrip = jest
      .spyOn(TripsService.prototype, 'createTrip')
      .mockResolvedValue({ tripId: 'trip-1' });

    await request(app).post('/api/trips').send({ parkSelections });

    expect(createTrip.mock.calls[0]?.[1]).toEqual({});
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
    const createTrip = jest.spyOn(TripsService.prototype, 'createTrip');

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

describe('large route bodies', () => {
  test('POST /api/trips accepts a route with 20000 geometry points', async () => {
    const { createApp } = await import('../src/app.js');
    const geometry = Array.from({ length: 20_000 }, (_, i) => [
      -105 + i / 1e5,
      40,
    ]);

    const response = await request(createApp())
      .post('/api/trips')
      .send({ parkSelections: [], route: { geometry } });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe('Add at least one park');
  });
});

describe('geocode endpoints', () => {
  afterEach(() => jest.restoreAllMocks());

  test('GET /api/geocode requires q of at least 3 characters', async () => {
    const search = jest.spyOn(GeocodingService.prototype, 'search');

    const response = await request(app).get('/api/geocode').query({ q: 'de' });

    expect(response.status).toBe(400);
    expect(search).not.toHaveBeenCalled();
  });

  test('GET /api/geocode returns places', async () => {
    jest.spyOn(GeocodingService.prototype, 'search').mockResolvedValue([start]);

    const response = await request(app).get('/api/geocode').query({ q: 'den' });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ success: true, data: { places: [start] } });
  });

  test('GET /api/geocode returns 503 when geocoding is unavailable', async () => {
    jest
      .spyOn(GeocodingService.prototype, 'search')
      .mockRejectedValue(
        new GeocodingUnavailableError('Geoapify answered HTTP 429'),
      );

    const response = await request(app).get('/api/geocode').query({ q: 'den' });

    expect(response.status).toBe(503);
  });

  test('GET /api/geocode/reverse returns the place', async () => {
    const reverse = jest
      .spyOn(GeocodingService.prototype, 'reverse')
      .mockResolvedValue(start);

    const response = await request(app)
      .get('/api/geocode/reverse')
      .query({ lat: '39.74', lon: '-104.99' });

    expect(response.status).toBe(200);
    expect(reverse).toHaveBeenCalledWith(39.74, -104.99);
    expect(response.body.data).toEqual({ place: start });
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
