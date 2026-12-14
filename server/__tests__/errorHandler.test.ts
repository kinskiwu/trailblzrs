import { randomUUID } from 'node:crypto';
import { format } from 'node:util';
import { AxiosError } from 'axios';
import { jest } from '@jest/globals';
import request from 'supertest';
import type { Express } from 'express';
import { GeocodeController } from '../src/controllers/geocodeController.js';
import { TripsController } from '../src/controllers/tripsController.js';
import { Router } from 'express';
import { createPlanRouter } from '../src/routes/planRouter.js';
import {
  GeocodingService,
  GeocodingUnavailableError,
} from '../src/services/geocodingService.js';
import { ParksService } from '../src/services/parksService.js';
import { TripsService } from '../src/services/tripsService.js';
import { UpstreamNotFoundError } from '../src/services/vehicleService.js';
import {
  ForbiddenError,
  GoneError,
  NotFoundError,
  PreconditionFailedError,
  UpstreamUnavailableError,
  ValidationError,
} from '../src/errors.js';
import { buildTestApp } from './support/buildTestApp.js';
import {
  fakeForecastService,
  fakeParksService,
  fakeTripsService,
  silentLogger,
  tripsRouterFor,
  stubAxios,
  stubParkModel,
  stubTripModel,
} from './support/stubs.js';

const selection = { parkId: 'park-1', visitDate: '2025-04-15' };

describe('error middleware', () => {
  let trips: ReturnType<typeof fakeTripsService>;
  let parks: ReturnType<typeof fakeParksService>;
  let app: Express;

  beforeEach(() => {
    trips = fakeTripsService();
    parks = fakeParksService();
    parks.getParksByIds.mockResolvedValue([{ parkId: 'park-1' }] as never);
    app = buildTestApp({
      trips: tripsRouterFor(
        new TripsController(
          trips,
          parks,
          fakeForecastService(),
          4,
          silentLogger,
        ),
      ),
    });
  });

  test('malformed JSON gets a 400 in the JSON envelope', async () => {
    const response = await request(app)
      .post('/api/trips')
      .set('Content-Type', 'application/json')
      .send('{"parkSelections":');

    expect(response.status).toBe(400);
    expect(response.headers['content-type']).toMatch(/application\/json/);
    expect(response.body.success).toBe(false);
  });

  test.each([
    ['POST', '/api/trips'],
    ['PUT', '/api/trips/trip-1'],
  ] as const)('%s with no body gets a 400, not a 500', async (method, path) => {
    const response =
      await request(app)[method.toLowerCase() as 'post' | 'put'](path);

    expect(response.status).toBe(400);
    expect(response.body.message).toBe('parkSelections must be an array');
  });

  test('an unexpected error becomes a 500 with no internal text', async () => {
    trips.createTrip.mockRejectedValue(
      new Error('Cast to embedded failed at path route.days'),
    );

    const response = await request(app)
      .post('/api/trips')
      .send({ parkSelections: [selection] });

    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      success: false,
      message: 'Something went wrong',
      details: null,
    });
    expect(JSON.stringify(response.body)).not.toContain('Cast to');
  });

  test('a geocoding outage becomes a 503', async () => {
    const geocoding = {
      search: jest
        .fn<GeocodingService['search']>()
        .mockRejectedValue(new GeocodingUnavailableError('timeout')),
      resolve: jest.fn<GeocodingService['resolve']>(),
      reverse: jest.fn<GeocodingService['reverse']>(),
    };
    const geocodeApp = buildTestApp({
      plan: createPlanRouter(
        { plan: jest.fn() } as never,
        new GeocodeController(geocoding),
      ),
    });

    const response = await request(geocodeApp)
      .get('/api/geocode')
      .query({ q: 'yosemite', sessionToken: randomUUID() });

    expect(response.status).toBe(503);
    expect(response.body.success).toBe(false);
  });
});

describe('error middleware mapping', () => {
  let consoleError: jest.SpiedFunction<typeof console.error>;

  beforeEach(() => {
    consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    consoleError.mockRestore();
  });

  const appThrowing = (error: unknown) => {
    const router = Router();
    router.get('/boom', async () => {
      throw error;
    });
    return buildTestApp({ plan: router });
  };

  test.each([
    [new ValidationError('Bad input', 'why'), 400, 'Bad input', 'why'],
    [new ValidationError('Bad input'), 400, 'Bad input', null],
    [new ForbiddenError(), 403, 'Not allowed', null],
    [new NotFoundError('Trip'), 404, 'Trip not found', null],
    [
      new GoneError('Trip is gone', 'restorable'),
      410,
      'Trip is gone',
      'restorable',
    ],
    [new GoneError('Trip is gone'), 410, 'Trip is gone', null],
    [new PreconditionFailedError('Trip changed'), 412, 'Trip changed', null],
    [
      new UpstreamUnavailableError('NWS is down'),
      503,
      'Service unavailable',
      'NWS is down',
    ],
  ])('%s maps to %i', async (error, status, message, details) => {
    const response = await request(appThrowing(error)).get('/api/boom');

    expect(response.status).toBe(status);
    expect(response.body).toEqual({ success: false, message, details });
  });

  test('a Google outage logs one line, and it holds no key', async () => {
    const key = 'FAKE-KEY-123';
    const url = `https://places.googleapis.com/v1/places:autocomplete?key=${key}`;
    const axiosError = Object.assign(
      new AxiosError(`Request failed for ${url}`, 'ERR_BAD_RESPONSE', {
        url,
        headers: { 'X-Goog-Api-Key': key } as never,
      }),
      { response: { status: 500 } },
    );
    const post = jest.fn(async () => {
      throw axiosError;
    });
    const geocodeApp = buildTestApp({
      plan: createPlanRouter(
        { plan: jest.fn() } as never,
        new GeocodeController(new GeocodingService({ get: post, post }, key)),
      ),
    });

    const response = await request(geocodeApp)
      .get('/api/geocode')
      .query({ q: 'yosemite', sessionToken: randomUUID() });

    expect(response.status).toBe(503);
    expect(consoleError).toHaveBeenCalledTimes(1);
    expect(format(...consoleError.mock.calls[0])).not.toContain(key);
    expect(JSON.stringify(response.body)).not.toContain(key);
  });

  test('a reverse-geocode miss answers 503 and logs no coordinates', async () => {
    const get = jest.fn(async () => ({
      data: { results: [], status: 'ZERO_RESULTS' },
    }));
    const geocodeApp = buildTestApp({
      plan: createPlanRouter(
        { plan: jest.fn() } as never,
        new GeocodeController(
          new GeocodingService({ get, post: get } as never, 'FAKE-KEY-123'),
        ),
      ),
    });

    const response = await request(geocodeApp)
      .get('/api/geocode/reverse')
      .query({ lat: '37.2123', lon: '-112.9456' });

    expect(response.status).toBe(503);
    expect(consoleError).toHaveBeenCalledTimes(1);
    const logged = format(...consoleError.mock.calls[0]);
    expect(logged).not.toContain('37.2123');
    expect(logged).not.toContain('112.9456');
  });

  test('a body over the limit gets a 413 in the JSON envelope', async () => {
    const response = await request(buildTestApp())
      .post('/api/trips')
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({ pad: 'x'.repeat(6 * 1024 * 1024) }));

    expect(response.status).toBe(413);
    expect(response.headers['content-type']).toMatch(/application\/json/);
    expect(response.body.success).toBe(false);
  });

  test('an unknown Content-Encoding gets a 415 in the JSON envelope', async () => {
    const response = await request(buildTestApp())
      .post('/api/trips')
      .set('Content-Type', 'application/json')
      .set('Content-Encoding', 'deflate-x')
      .send('{}');

    expect(response.status).toBe(415);
    expect(response.headers['content-type']).toMatch(/application\/json/);
    expect(response.body).toEqual({
      success: false,
      message: 'unsupported content encoding "deflate-x"',
      details: null,
    });
    expect(consoleError).not.toHaveBeenCalled();
  });

  test.each([
    ['a 4xx without expose', { status: 418, expose: false }],
    ['a 5xx with expose', { status: 502, expose: true }],
  ])('%s still becomes a logged 500', async (_name, props) => {
    const response = await request(
      appThrowing(Object.assign(new Error('internal detail'), props)),
    ).get('/api/boom');

    expect(response.status).toBe(500);
    expect(response.body.message).toBe('Something went wrong');
    expect(consoleError).toHaveBeenCalledTimes(1);
  });

  test('a typed error from a service keeps its status', async () => {
    const tripModel = stubTripModel();
    tripModel.query.lean.mockRejectedValue(new UpstreamUnavailableError('db'));
    const service = new TripsService(tripModel.model, Date.now);
    const router = Router();
    router.get('/boom', async () => {
      await service.listTrips('u1', 10);
    });

    const response = await request(buildTestApp({ plan: router })).get(
      '/api/boom',
    );

    expect(response.status).toBe(503);
  });

  test('a 500 log leaves out the keys on an axios error', async () => {
    const axiosError = new AxiosError('boom', 'ERR_BAD_RESPONSE', {
      headers: { 'X-Api-Key': 'test-key-not-real' } as never,
      params: { key: 'test-key-not-real-2' },
    });

    await request(appThrowing(axiosError)).get('/api/boom');

    const logged = format(...consoleError.mock.calls[0]);
    expect(consoleError).toHaveBeenCalledTimes(1);
    expect(logged).toContain('boom');
    expect(logged).not.toContain('test-key-not-real');
  });

  test('a typed error from the parks service keeps its status', async () => {
    const parkModel = stubParkModel();
    parkModel.find.mockRejectedValue(new UpstreamUnavailableError('db'));
    const service = new ParksService(
      stubAxios().client,
      'test-key',
      parkModel.model,
      () => 0,
    );
    const router = Router();
    router.get('/boom', async () => {
      await service.getParksByIds(['a']);
    });

    const response = await request(buildTestApp({ plan: router })).get(
      '/api/boom',
    );

    expect(response.status).toBe(503);
  });

  test('an untyped service failure logs once', async () => {
    const tripModel = stubTripModel();
    tripModel.query.lean.mockRejectedValue(new Error('connection reset'));
    const service = new TripsService(tripModel.model, Date.now);
    const router = Router();
    router.get('/boom', async () => {
      await service.listTrips('u1', 10);
    });

    const response = await request(buildTestApp({ plan: router })).get(
      '/api/boom',
    );

    expect(response.status).toBe(500);
    expect(consoleError).toHaveBeenCalledTimes(1);
  });

  test('a missing upstream record is not an upstream outage', () => {
    expect(new UpstreamNotFoundError('x')).not.toBeInstanceOf(
      UpstreamUnavailableError,
    );
  });

  test('geocoding and routing outages are upstream outages', () => {
    expect(new GeocodingUnavailableError('x')).toBeInstanceOf(
      UpstreamUnavailableError,
    );
  });
});
