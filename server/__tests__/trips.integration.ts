import { jest } from '@jest/globals';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import type { Express } from 'express';
import type { SessionUser } from '../src/auth.js';
import { Trip } from '../src/models/tripModel.js';
import { NotFoundError } from '../src/errors.js';
import { signedInAuth } from './support/authStubs.js';
import { TripsController } from '../src/controllers/tripsController.js';
import { TripRouteController } from '../src/controllers/tripRouteController.js';
import type { GeocodingService } from '../src/services/geocodingService.js';
import type { RoutingService } from '../src/services/routingService.js';
import { TripRouteService } from '../src/services/tripRouteService.js';
import { TRIP_RETENTION_MS } from '../src/services/tripLifecycle.js';
import { TripsService } from '../src/services/tripsService.js';
import { buildTestApp } from './support/buildTestApp.js';
import {
  fakeForecastService,
  fakeParksService,
  fakeTripsService,
  stubTripModel,
  silentLogger,
  tripsRouterFor,
} from './support/stubs.js';

let app: Express;
let parks: ReturnType<typeof fakeParksService>;
let forecast: ReturnType<typeof fakeForecastService>;
let trips: ReturnType<typeof fakeTripsService>;
let tripModel: ReturnType<typeof stubTripModel>;
let modelApp: Express;

beforeEach(() => {
  parks = fakeParksService();
  parks.getParkImages.mockResolvedValue([]);
  forecast = fakeForecastService();
  trips = fakeTripsService();
  tripModel = stubTripModel();
  modelApp = buildTestApp({
    trips: tripsRouterFor(
      new TripsController(
        new TripsService(tripModel.model, Date.now),
        parks,
        forecast,
        4,
        silentLogger,
      ),
    ),
  });
  app = buildTestApp({
    trips: tripsRouterFor(
      new TripsController(trips, parks, forecast, 4, silentLogger),
    ),
  });
});

describe('Trips API', () => {
  test('POST /api/trips creates a new trip', async () => {
    const parkSelections = Array(5)
      .fill(null)
      .map((_, i) => ({
        parkId: `park-${i}`,
        visitDate: '2025-04-15',
      }));

    // Mock parks service to return data for all requested parks
    parks.getParksByIds.mockResolvedValue(
      parkSelections.map((selection) => ({
        parkId: selection.parkId,
        name: `Mock Park ${selection.parkId}`,
        state: 'CA',
        npsLink: `https://mock.com/${selection.parkId}`,
        directions: `https://mock.com/${selection.parkId}/directions`,
        geolocation: { latitude: 35, longitude: -120 },
      })) as never,
    );

    // Mock forecast service to return consistent weather data
    forecast.getForecastByParkId.mockResolvedValue({
      high: 75,
      low: 50,
      weather: 'Sunny',
      windSpeed: '5 mph',
      humidity: 40,
      precipitationChance: 10,
      icon: 'https://mock.com/icon.png',
    });

    // Mock trip creation to return a valid trip ID
    trips.createTrip.mockResolvedValue({
      tripId: 'test-trip-id',
      tripDetails: [],
    } as never);

    const response = await request(app)
      .post('/api/trips')
      .send({ parkSelections });

    expect(response.status).toBe(201);
    expect(response.body.success).toBe(true);
  });

  test('POST /api/trips saves the trip for the signed-in user and ignores an ownerId in the body', async () => {
    parks.getParksByIds.mockResolvedValue([{ parkId: 'park-1' }] as never);
    forecast.getForecastByParkId.mockRejectedValue(new Error('NWS down'));
    const createTrip = trips.createTrip.mockResolvedValue({ tripId: 't' });

    await request(app)
      .post('/api/trips')
      .send({
        ownerId: 'someone-else',
        parkSelections: [{ parkId: 'park-1', visitDate: '2025-04-15' }],
      });

    expect(createTrip.mock.calls[0]?.[0]).toEqual({
      userId: 'test-user',
      name: 'Test User',
    });
    expect(createTrip.mock.calls[0]?.[2]).not.toHaveProperty('ownerId');
  });

  test('POST /api/trips validates input', async () => {
    const response = await request(app)
      .post('/api/trips')
      .send({ revision: 0 });

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
    expect(response.body.message).toBe('parkSelections must be an array');
  });

  test('POST /api/trips saves a trip with no parks and no dates', async () => {
    const createTrip = trips.createTrip.mockResolvedValue({ tripId: 't' });

    const response = await request(app)
      .post('/api/trips')
      .send({ parkSelections: [] });

    expect(response.status).toBe(201);
    expect(createTrip.mock.calls[0]?.[1]).toEqual([]);
    expect(forecast.getForecastByParkId).not.toHaveBeenCalled();
  });

  test('POST /api/trips still saves when a park forecast fails', async () => {
    parks.getParksByIds.mockResolvedValue([
      {
        parkId: 'park-1',
        name: 'Park',
        state: 'CA',
        npsLink: 'l',
        directions: 'd',
      },
    ] as never);
    forecast.getForecastByParkId.mockRejectedValue(new Error('NWS down'));
    const createTrip = trips.createTrip.mockResolvedValue({
      tripId: 'test-trip-id',
    });

    const response = await request(app)
      .post('/api/trips')
      .send({
        parkSelections: [{ parkId: 'park-1', visitDate: '2025-04-15' }],
      });

    expect(response.status).toBe(201);
    expect(createTrip.mock.calls[0]?.[1][0]?.forecastDetails[0]).toEqual({
      parkId: 'park-1',
      high: null,
      low: null,
      weather: null,
      windSpeed: null,
      humidity: null,
      precipitationChance: null,
      icon: null,
    });
  });

  test('POST /api/trips returns 400 naming the parks that are missing from the DB', async () => {
    parks.getParksByIds.mockResolvedValue([]);

    const response = await request(app)
      .post('/api/trips')
      .send({
        parkSelections: [{ parkId: 'park-1', visitDate: '2025-04-15' }],
      });

    expect(response.status).toBe(400);
    expect(response.body.message).toContain('Unknown park');
    expect(response.body.details).toBe('park-1');
  });

  test('PUT /api/trips/:tripId updates an existing trip', async () => {
    parks.getParksByIds.mockResolvedValue([
      {
        parkId: 'park-1',
        name: 'Park',
        state: 'CA',
        npsLink: 'l',
        directions: 'd',
      },
    ] as never);
    forecast.getForecastByParkId.mockResolvedValue({
      high: 75,
      low: 50,
      weather: 'Sunny',
      windSpeed: '5 mph',
      humidity: 40,
      precipitationChance: 10,
      icon: 'https://mock.com/icon.png',
    });
    const updateTrip = trips.updateTrip.mockResolvedValue({
      tripId: 'trip-1',
      revision: 1,
    });

    const response = await request(app)
      .put('/api/trips/trip-1')
      .send({
        parkSelections: [{ parkId: 'park-1', visitDate: '2025-04-15' }],
        revision: 0,
      });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      success: true,
      data: { tripId: 'trip-1', revision: 1 },
    });
    expect(updateTrip.mock.calls[0]?.slice(1, 3)).toEqual(['trip-1', 0]);
  });

  test('PUT /api/trips/:tripId returns 404 for a missing trip', async () => {
    parks.getParksByIds.mockResolvedValue([{ parkId: 'park-1' }] as never);
    forecast.getForecastByParkId.mockRejectedValue(new Error('NWS down'));
    trips.updateTrip.mockRejectedValue(new NotFoundError('Trip'));

    const response = await request(app)
      .put('/api/trips/missing')
      .send({
        parkSelections: [{ parkId: 'park-1', visitDate: '2025-04-15' }],
        revision: 0,
      });

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      success: false,
      message: 'Trip not found',
      details: null,
    });
  });

  test('PUT /api/trips/:tripId saves a trip with its parks removed', async () => {
    const updateTrip = trips.updateTrip.mockResolvedValue({
      tripId: 'trip-1',
      revision: 3,
    });

    const response = await request(app)
      .put('/api/trips/trip-1')
      .send({ parkSelections: [], revision: 2 });

    expect(response.status).toBe(200);
    expect(updateTrip.mock.calls[0]?.[3]).toEqual([]);
  });

  test('PUT /api/trips/:tripId accepts a past date and stores null forecast', async () => {
    parks.getParksByIds.mockResolvedValue([{ parkId: 'park-1' }] as never);
    forecast.getForecastByParkId.mockRejectedValue(
      new Error('date in the past'),
    );
    const updateTrip = trips.updateTrip.mockResolvedValue({
      tripId: 'trip-1',
      revision: 1,
    });

    const response = await request(app)
      .put('/api/trips/trip-1')
      .send({
        parkSelections: [{ parkId: 'park-1', visitDate: '2020-01-01' }],
        revision: 0,
      });

    expect(response.status).toBe(200);
    expect(updateTrip.mock.calls[0]?.[3][0]?.forecastDetails[0]).toEqual({
      parkId: 'park-1',
      high: null,
      low: null,
      weather: null,
      windSpeed: null,
      humidity: null,
      precipitationChance: null,
      icon: null,
    });
  });

  const stubTripQuery = (docs: unknown[]) => {
    tripModel.query.lean.mockResolvedValue(docs);
    return { find: tripModel.find, query: tripModel.query };
  };

  test('GET /api/trips lists summaries newest first with date range, park count and photos filled from the park catalog, with no stored images needed', async () => {
    const { find, query } = stubTripQuery([
      {
        tripId: 'newer',
        updatedAt: new Date('2026-12-05T10:00:00.000Z'),
        tripDetails: [
          { date: '2026-12-09', parkDetails: [{ parkId: 'a' }] },
          {
            date: '2026-12-07',
            parkDetails: [{ parkId: 'b' }, { parkId: 'c' }],
          },
        ],
      },
      {
        tripId: 'older',
        updatedAt: new Date('2026-12-01T10:00:00.000Z'),
        tripDetails: [{ date: '2026-12-02', parkDetails: [{ parkId: 'd' }] }],
      },
    ]);

    parks.getParkImages.mockResolvedValue([
      { parkId: 'a', image: 'a.jpg' },
      { parkId: 'b', image: 'b.jpg' },
      { parkId: 'c', image: 'c.jpg' },
      { parkId: 'd', image: null },
    ] as never);

    const response = await request(modelApp).get('/api/trips');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      success: true,
      data: {
        trips: [
          {
            tripId: 'newer',
            startDate: '2026-12-07',
            endDate: '2026-12-09',
            parkCount: 3,
            updatedAt: '2026-12-05T10:00:00.000Z',
            parkIds: ['a', 'b', 'c'],
            days: [
              { date: '2026-12-07', parkIds: ['b', 'c'] },
              { date: '2026-12-09', parkIds: ['a'] },
            ],
            parkImages: ['a.jpg', 'b.jpg', 'c.jpg'],
            dayImages: [
              { date: '2026-12-07', image: 'b.jpg' },
              { date: '2026-12-09', image: 'a.jpg' },
            ],
          },
          {
            tripId: 'older',
            startDate: '2026-12-02',
            endDate: '2026-12-02',
            parkCount: 1,
            updatedAt: '2026-12-01T10:00:00.000Z',
            parkIds: ['d'],
            days: [{ date: '2026-12-02', parkIds: ['d'] }],
          },
        ],
      },
    });
    expect(find).toHaveBeenCalledWith(
      { ownerId: 'test-user', deletedAt: null },
      'tripId tripDetails.date tripDetails.parkDetails.parkId route.days.date updatedAt name coverImage vehicle.label',
    );
    expect(query.sort).toHaveBeenCalledWith({ updatedAt: -1 });
    expect(query.limit).toHaveBeenCalledWith(20);
  });

  test('GET /api/trips caps limit at 100 and rejects non-numbers with 400', async () => {
    const { find, query } = stubTripQuery([]);

    const capped = await request(modelApp).get('/api/trips?limit=500');
    expect(capped.status).toBe(200);
    expect(query.limit).toHaveBeenLastCalledWith(100);

    const accepted = await request(modelApp).get('/api/trips?limit=5');
    expect(accepted.status).toBe(200);
    expect(query.limit).toHaveBeenLastCalledWith(5);

    find.mockClear();
    for (const limit of ['abc', '0', '-1', '1.5', '']) {
      const rejected = await request(modelApp).get(`/api/trips?limit=${limit}`);
      expect(rejected.status).toBe(400);
      expect(rejected.body.success).toBe(false);
    }
    expect(find).not.toHaveBeenCalled();
  });

  test('GET /api/trips returns an empty list when there are no trips', async () => {
    stubTripQuery([]);

    const response = await request(modelApp).get('/api/trips');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ success: true, data: { trips: [] } });
  });

  test('GET /api/trips/:tripId reads createdAt and updatedAt with the trip', async () => {
    await request(modelApp).get('/api/trips/trip-1');

    expect(tripModel.findOne).toHaveBeenCalledWith(
      { tripId: 'trip-1' },
      'tripId tripDetails route vehicle feesAndTolls name coverImage ownerId ownerName createdAt updatedAt deletedAt revision',
    );
  });

  test('GET /api/trips/:tripId returns a trip', async () => {
    // Mock trip service to return a valid trip
    trips.getTripById.mockResolvedValue({
      tripId: 'test-trip-id',
      tripDetails: [],
    } as never);

    const response = await request(app).get('/api/trips/test-trip-id');

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
  });

  test('GET /api/trips/:tripId returns 404 for missing trip', async () => {
    // Mock trip service to return null (trip not found)
    trips.getTripById.mockResolvedValue(null);

    const response = await request(app).get('/api/trips/missing');

    expect(response.status).toBe(404);
    expect(response.body.success).toBe(false);
  });
});

describe('Trips API ownership against MongoDB', () => {
  const ana: SessionUser = { userId: 'u1', name: 'Ana Wu' };
  const ben: SessionUser = { userId: 'u2', name: 'Ben Wu' };
  const selections = [
    { parkId: 'park-a', visitDate: '2026-12-10' },
    { parkId: 'park-b', visitDate: '2026-12-11' },
  ];
  let mongod: MongoMemoryServer;
  let asAna: Express;
  let asBen: Express;
  let clock = 0;

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());
  }, 120_000);

  afterAll(async () => {
    await mongoose.disconnect();
    await mongod?.stop();
  });

  beforeEach(() => {
    parks.getParksByIds.mockImplementation((async (ids: string[]) =>
      ids.map((parkId) => ({
        parkId,
        name: parkId,
        state: 'CA',
        npsLink: 'l',
        directions: 'd',
        image: `https://img/${parkId}.jpg`,
      }))) as never);
    forecast.getForecastByParkId.mockRejectedValue(new Error('NWS down'));
    clock = Date.now();
    const tripsService = new TripsService(Trip, () => clock);
    const controller = new TripsController(
      tripsService,
      parks,
      forecast,
      4,
      silentLogger,
    );
    const routeController = new TripRouteController(
      new TripRouteService(
        tripsService,
        parks,
        { directions: jest.fn<RoutingService['directions']>() },
        {
          resolve: jest.fn<GeocodingService['resolve']>(),
          findPlaceId: jest.fn<GeocodingService['findPlaceId']>(),
        },
      ),
    );
    const appFor = (user: SessionUser) =>
      buildTestApp(
        { trips: tripsRouterFor(controller, routeController) },
        { auth: signedInAuth(user) },
      );
    asAna = appFor(ana);
    asBen = appFor(ben);
  });

  afterEach(async () => {
    await Trip.deleteMany({});
  });

  const save = (app: Express, body: object = {}) =>
    request(app)
      .post('/api/trips')
      .send({ parkSelections: selections, ...body });

  test('GET /api/trips lists only the caller’s trips', async () => {
    const anas = (await save(asAna)).body.data.tripId;
    await save(asBen);

    const list = await request(asAna).get('/api/trips');

    expect(
      list.body.data.trips.map((t: { tripId: string }) => t.tripId),
    ).toEqual([anas]);
  });

  test('PUT by a non-owner is 403, by the owner is 200, and ownerId never changes', async () => {
    const { tripId } = (await save(asAna)).body.data;
    const put = (app: Express, body: object = {}) =>
      request(app)
        .put(`/api/trips/${tripId}`)
        .send({ parkSelections: selections, revision: 0, ...body });

    const refused = await put(asBen);
    const accepted = await put(asAna, { ownerId: 'u2' });

    expect(refused.status).toBe(403);
    expect(accepted.status).toBe(200);
    expect((await Trip.findOne({ tripId }))?.ownerId).toBe('u1');
  });

  test('PUT of an unknown trip is 404', async () => {
    const response = await request(asAna)
      .put('/api/trips/missing')
      .send({ parkSelections: selections, revision: 0 });

    expect(response.status).toBe(404);
  });

  test('POST ignores an ownerId in the body', async () => {
    const { tripId } = (await save(asAna, { ownerId: 'u2' })).body.data;

    expect((await Trip.findOne({ tripId }))?.ownerId).toBe('u1');
  });

  test('GET /api/trips/:id lets another user read it with isOwner false and the owner’s name', async () => {
    const { tripId } = (await save(asAna)).body.data;

    const other = await request(asBen).get(`/api/trips/${tripId}`);
    const own = await request(asAna).get(`/api/trips/${tripId}`);

    expect(other.status).toBe(200);
    expect(other.body.data).toMatchObject({
      isOwner: false,
      ownerName: 'Ana Wu',
    });
    expect(other.body.data).not.toHaveProperty('ownerId');
    expect(own.body.data.isOwner).toBe(true);
  });

  test('a deleted trip is 410 and off the list until it is restored', async () => {
    const { tripId } = (await save(asAna)).body.data;
    const listedIds = async () =>
      (await request(asAna).get('/api/trips')).body.data.trips.map(
        (t: { tripId: string }) => t.tripId,
      );

    const deleted = await request(asAna).delete(`/api/trips/${tripId}`);
    const read = await request(asAna).get(`/api/trips/${tripId}`);
    const whileDeleted = await listedIds();
    const restored = await request(asAna).post(`/api/trips/${tripId}/restore`);

    expect(deleted.status).toBe(204);
    expect(deleted.text).toBe('');
    expect(read.status).toBe(410);
    expect(read.body.details).toBe('restorable');
    expect(whileDeleted).toEqual([]);
    expect(restored.status).toBe(200);
    expect(restored.body).toEqual({ success: true, data: { tripId } });
    expect(await listedIds()).toEqual([tripId]);
  });

  test('revisions count writes: POST starts at 0, PUT and PATCH add 1, and a rename keeps the parks, and a trip saved before revisions counts as 0', async () => {
    const { tripId } = (await save(asAna, { revision: 9 })).body.data;
    const revisionOf = async () =>
      (await request(asAna).get(`/api/trips/${tripId}`)).body.data.revision;
    expect(await revisionOf()).toBe(0);

    const replaced = await request(asAna)
      .put(`/api/trips/${tripId}`)
      .send({ parkSelections: selections, revision: 0 });
    const renamed = await request(asAna)
      .patch(`/api/trips/${tripId}`)
      .send({ name: ' Fall trip ', revision: 1 });
    const cleared = await request(asAna)
      .patch(`/api/trips/${tripId}`)
      .send({ name: '  ', revision: 2 });

    expect(replaced.body.data).toEqual({ tripId, revision: 1 });
    expect(renamed.body).toEqual({
      success: true,
      data: { tripId, revision: 2 },
    });
    expect(cleared.body.data.revision).toBe(3);
    expect(await revisionOf()).toBe(3);
    const stored = await Trip.findOne({ tripId });
    expect(stored?.name).toBeUndefined();
    expect(stored?.tripDetails).toHaveLength(2);
    expect(forecast.getForecastByParkId).toHaveBeenCalledTimes(4);

    const legacy = (await save(asAna)).body.data.tripId;
    await Trip.collection.updateOne(
      { tripId: legacy },
      { $unset: { revision: '' } },
    );
    const patchLegacy = () =>
      request(asAna)
        .patch(`/api/trips/${legacy}`)
        .send({ name: 'Old trip', revision: 0 });
    expect((await patchLegacy()).body.data.revision).toBe(1);
    expect((await patchLegacy()).status).toBe(412);
  });

  const withCallers = { ana: () => asAna, ben: () => asBen };

  type WriteCase = [
    string,
    'put' | 'patch',
    'ana' | 'ben',
    object | undefined,
    number,
  ];
  const BODY = { parkSelections: selections };

  test.each<WriteCase>([
    ['stale PATCH', 'patch', 'ana', { name: 'x', revision: 4 }, 412],
    ['stale PUT', 'put', 'ana', { ...BODY, revision: 4 }, 412],
    ['PATCH without revision', 'patch', 'ana', { name: 'x' }, 400],
    ['PUT without revision', 'put', 'ana', BODY, 400],
    ['string revision', 'patch', 'ana', { name: 'x', revision: '0' }, 400],
    ['negative revision', 'patch', 'ana', { name: 'x', revision: -1 }, 400],
    ['fractional revision', 'put', 'ana', { ...BODY, revision: 0.5 }, 400],
    ['object revision', 'put', 'ana', { ...BODY, revision: {} }, 400],
    ['PATCH without a name', 'patch', 'ana', { revision: 0 }, 400],
    [
      'PATCH with a 61-character name',
      'patch',
      'ana',
      { name: 'a'.repeat(61), revision: 0 },
      400,
    ],
    ['PATCH by another user', 'patch', 'ben', { name: 'x', revision: 0 }, 403],
    [
      'PATCH at the current revision',
      'patch',
      'ana',
      { name: 'x', revision: 0 },
      200,
    ],
  ])('%s', async (_label, method, caller, body, status) => {
    const { tripId } = (await save(asAna)).body.data;

    const response = await request(withCallers[caller]())
      [method](`/api/trips/${tripId}`)
      .send(body);

    expect(response.status).toBe(status);
  });

  test('two PATCH requests on one revision: exactly one wins', async () => {
    const { tripId } = (await save(asAna)).body.data;

    const responses = await Promise.all(
      ['First name', 'Second name'].map((name) =>
        request(asAna)
          .patch(`/api/trips/${tripId}`)
          .send({ name, revision: 0 }),
      ),
    );

    expect(responses.map((response) => response.status).sort()).toEqual([
      200, 412,
    ]);
    expect((await Trip.findOne({ tripId }))?.revision).toBe(1);
  });

  type TripState = 'live' | 'deleted' | 'purged';
  const MISSING = 'missing';

  test.each<
    [
      string,
      TripState | typeof MISSING,
      'ana' | 'ben',
      string,
      string,
      number,
      string | null,
    ]
  >([
    ['repeat DELETE', 'deleted', 'ana', 'delete', '', 204, null],
    ['DELETE by another user', 'live', 'ben', 'delete', '', 403, null],
    ['DELETE of a missing trip', MISSING, 'ana', 'delete', '', 404, null],
    ['DELETE past retention', 'purged', 'ana', 'delete', '', 404, null],
    ['GET past retention', 'purged', 'ana', 'get', '', 404, null],
    ['PUT on a deleted trip', 'deleted', 'ana', 'put', '', 410, null],
    ['PATCH on a deleted trip', 'deleted', 'ana', 'patch', '', 410, null],
    ['PATCH of a missing trip', MISSING, 'ana', 'patch', '', 404, null],
    [
      'PUT on a deleted trip by another user',
      'deleted',
      'ben',
      'put',
      '',
      410,
      null,
    ],
    [
      'route of a deleted trip',
      'deleted',
      'ana',
      'get',
      '/route',
      410,
      'restorable',
    ],
    [
      'GET of a deleted trip by another user',
      'deleted',
      'ben',
      'get',
      '',
      410,
      null,
    ],
    [
      'restore by another user',
      'deleted',
      'ben',
      'post',
      '/restore',
      403,
      null,
    ],
    ['restore after purge', 'purged', 'ana', 'post', '/restore', 404, null],
    ['restore of a live trip', 'live', 'ana', 'post', '/restore', 200, null],
  ])('%s', async (_, state, caller, method, suffix, status, details) => {
    const { tripId } = (await save(asAna)).body.data;
    if (state !== 'live') {
      await request(asAna).delete(`/api/trips/${tripId}`);
    }
    if (state === 'purged') clock += TRIP_RETENTION_MS + 1;
    const id = state === MISSING ? MISSING : tripId;

    const response = await request(withCallers[caller]())
      [method as 'get'](`/api/trips/${id}${suffix}`)
      .send(
        {
          put: { parkSelections: selections, revision: 0 },
          patch: { name: 'x', revision: 0 },
        }[method as 'put' | 'patch'],
      );

    expect(response.status).toBe(status);
    if (status === 410) expect(response.body.details).toBe(details);
  });

  test('a blank name stores no name, a name is trimmed, and 61 characters is 400', async () => {
    const blank = (await save(asAna, { name: '   ' })).body.data.tripId;
    const named = (await save(asAna, { name: ' Fall trip ' })).body.data.tripId;
    const tooLong = await save(asAna, { name: 'a'.repeat(61) });

    expect((await Trip.findOne({ tripId: blank }))?.name).toBeUndefined();
    expect((await Trip.findOne({ tripId: named }))?.name).toBe('Fall trip');
    expect(tooLong.status).toBe(400);
  });

  test('a hand-entered car with no vehicleId or fuelType saves and reloads', async () => {
    const handEnteredCar = {
      label: 'Your car',
      mpg: 31,
      passengers: 3,
      pricePerGallon: 3.25,
    };
    const route = {
      startPlaceId: 'S',
      endPlaceId: 'S',
      roundTrip: true,
      maxDriveHours: 6,
      days: [
        { date: '2026-12-10', parkIds: ['park-a'] },
        { date: '2026-12-11', parkIds: ['park-b'] },
      ],
    };

    const saved = await save(asAna, { route, vehicle: handEnteredCar });
    const reloaded = await request(asAna).get(
      `/api/trips/${saved.body.data.tripId}`,
    );

    expect(saved.status).toBe(201);
    expect(reloaded.body.data.vehicle).toEqual(handEnteredCar);
  });

  test('fees and tolls save on the trip with no vehicle, reload, and clear on a PUT without them', async () => {
    const withFees = await save(asAna, { feesAndTolls: 35.5 });
    const { tripId } = withFees.body.data;
    const reload = async () =>
      (await request(asAna).get(`/api/trips/${tripId}`)).body.data;

    const saved = await reload();
    await request(asAna)
      .put(`/api/trips/${tripId}`)
      .send({ parkSelections: selections, revision: saved.revision });

    expect(saved.feesAndTolls).toBe(35.5);
    expect(saved.vehicle).toBeUndefined();
    expect((await reload()).feesAndTolls).toBeUndefined();
  });

  test('a PUT without a name clears it', async () => {
    const { tripId } = (await save(asAna, { name: 'Fall trip' })).body.data;

    await request(asAna)
      .put(`/api/trips/${tripId}`)
      .send({ parkSelections: selections, revision: 0 });

    expect((await Trip.findOne({ tripId }))?.name).toBeUndefined();
  });

  test('summaries carry the name and the first park’s image as coverImage', async () => {
    await save(asAna, { name: 'Fall trip' });

    const { trips } = (await request(asAna).get('/api/trips')).body.data;

    expect(trips[0]).toMatchObject({
      name: 'Fall trip',
      coverImage: 'https://img/park-a.jpg',
    });
  });
});
