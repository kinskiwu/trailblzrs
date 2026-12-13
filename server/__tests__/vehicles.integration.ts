import { readFileSync } from 'node:fs';
import request from 'supertest';
import axios, { AxiosError } from 'axios';
import { jest } from '@jest/globals';
import {
  VehicleService,
  bodyTypeFromClass,
} from '../src/services/vehicleService.js';
import { VehiclesController } from '../src/controllers/vehiclesController.js';
import { createVehiclesRouter } from '../src/routes/vehiclesRouter.js';
import type { BodyType } from '../src/types.js';
import { buildTestApp } from './support/buildTestApp.js';

const BASE_URL = 'https://www.fueleconomy.gov/ws/rest';
const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;
const CLOCK_START_MS = 1000;

const fixture = (name: string): unknown =>
  JSON.parse(
    readFileSync(
      new URL(`./fixtures/fueleconomy/${name}.json`, import.meta.url),
      'utf8',
    ),
  );

const buildApp = () => {
  const get = jest.fn<(url: string, config?: object) => Promise<unknown>>();
  const clock = {
    elapsed: 0,
    now: () => CLOCK_START_MS + clock.elapsed,
  };
  const service = new VehicleService(
    { get } as unknown as Pick<typeof axios, 'get'>,
    clock,
  );
  const app = buildTestApp({
    vehicles: createVehiclesRouter(new VehiclesController(service)),
  });
  return { app, get, clock, service };
};

const notFoundAxiosError = () =>
  new AxiosError('Not Found', 'ERR_BAD_REQUEST', undefined, undefined, {
    status: 404,
  } as never);

const respondWith = (
  get: ReturnType<typeof buildApp>['get'],
  responses: Record<string, unknown>,
) =>
  get.mockImplementation(async (url) => {
    if (!(url in responses)) throw new Error(`unstubbed request: ${url}`);
    return { data: responses[url] };
  });

describe('vehicle lookup', () => {
  test('GET /api/vehicles/models returns menu items for year and make', async () => {
    const { app, get } = buildApp();
    respondWith(get, {
      [`${BASE_URL}/vehicle/menu/model`]: fixture('models-2025-toyota'),
    });

    const response = await request(app).get(
      '/api/vehicles/models?year=2025&make=Toyota',
    );

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      success: true,
      data: {
        items: [
          { text: '4Runner 2WD', value: '4Runner 2WD' },
          { text: '4Runner 4WD', value: '4Runner 4WD' },
          { text: 'Sienna 2WD', value: 'Sienna 2WD' },
          { text: 'Sienna AWD', value: 'Sienna AWD' },
        ],
      },
    });
    expect(get).toHaveBeenCalledWith(
      `${BASE_URL}/vehicle/menu/model`,
      expect.objectContaining({
        params: { year: '2025', make: 'Toyota' },
        headers: { Accept: 'application/json' },
      }),
    );
  });

  test('options normalises a single-object menuItem into an array', async () => {
    const { app, get } = buildApp();
    respondWith(get, {
      [`${BASE_URL}/vehicle/menu/options`]: fixture('options-single'),
    });

    const response = await request(app).get(
      '/api/vehicles/options?year=2025&make=Toyota&model=Sienna%202WD',
    );

    expect(response.body.data.items).toEqual([
      { text: 'Auto (AV-S6), 4 cyl, 2.5 L', value: '48904' },
    ]);
  });

  test('an empty upstream menu (null body) returns no items', async () => {
    const { app, get } = buildApp();
    respondWith(get, { [`${BASE_URL}/vehicle/menu/model`]: null });

    const response = await request(app).get(
      '/api/vehicles/models?year=1900&make=Nope',
    );

    expect(response.body.data.items).toEqual([]);
  });

  test('GET /api/vehicles/48904 maps comb08 "36" to mpg 36 and builds the label "2025 Toyota Sienna 2WD"', async () => {
    const { app, get } = buildApp();
    respondWith(get, {
      [`${BASE_URL}/vehicle/48904`]: fixture('vehicle-48904'),
    });

    const response = await request(app).get('/api/vehicles/48904');

    expect(response.body).toEqual({
      success: true,
      data: {
        vehicle: {
          vehicleId: 48904,
          label: '2025 Toyota Sienna 2WD',
          mpg: 36,
          cityMpg: 36,
          highwayMpg: 36,
          fuelType: 'Regular',
          vehicleClass: 'Minivan - 2WD',
          bodyType: 'minivan',
        },
      },
    });
  });

  test('GET /api/fuel-prices parses strings to numbers', async () => {
    const { app, get } = buildApp();
    respondWith(get, { [`${BASE_URL}/fuelprices`]: fixture('fuelprices') });

    const response = await request(app).get('/api/fuel-prices');

    expect(response.body).toEqual({
      success: true,
      data: {
        prices: { regular: 3.64, midgrade: 4.28, premium: 4.69, diesel: 5.7 },
      },
    });
  });

  test.each([
    [
      'menus',
      7 * DAY_MS,
      `${BASE_URL}/vehicle/menu/year`,
      'years',
      (s: VehicleService) => s.getYears(),
    ],
    [
      'vehicle records',
      30 * DAY_MS,
      `${BASE_URL}/vehicle/48904`,
      'vehicle-48904',
      (s: VehicleService) => s.getVehicle(48904),
    ],
    [
      'fuel prices',
      12 * HOUR_MS,
      `${BASE_URL}/fuelprices`,
      'fuelprices',
      (s: VehicleService) => s.getFuelPrices(),
    ],
  ])(
    '%s are cached for their lifetime, then fetched again',
    async (_, lifetime, url, fixtureName, lookup) => {
      const { service, get, clock } = buildApp();
      respondWith(get, { [url]: fixture(fixtureName) });

      await lookup(service);
      clock.elapsed = lifetime - 1;
      await lookup(service);
      expect(get).toHaveBeenCalledTimes(1);

      clock.elapsed = lifetime + 1;
      await lookup(service);
      expect(get).toHaveBeenCalledTimes(2);
    },
  );

  test.each<[string, BodyType]>([
    ['Minivan - 2WD', 'minivan'],
    ['Minivan - 4WD', 'minivan'],
    ['Small Sport Utility Vehicle 4WD', 'suv'],
    ['Standard Sport Utility Vehicle 2WD', 'suv'],
    ['Standard Pickup Trucks', 'pickup'],
    ['Small Pickup Trucks 2WD', 'pickup'],
    ['Vans, Passenger Type', 'van'],
    ['Vans, Cargo Types', 'van'],
    ['Small Station Wagons', 'wagon'],
    ['Midsize-Large Station Wagons', 'wagon'],
    ['Two Seaters', 'coupe'],
    ['Minicompact Cars', 'coupe'],
    ['Midsize Cars', 'sedan'],
    ['Compact Cars', 'sedan'],
    ['Special Purpose Vehicle 2WD', 'sedan'],
    ['', 'sedan'],
  ])('bodyTypeFromClass maps "%s" to %s', (vehicleClass, expected) => {
    expect(bodyTypeFromClass(vehicleClass)).toBe(expected);
  });

  test.each([
    ['makes without a year', '/api/vehicles/makes'],
    ['models without a make', '/api/vehicles/models?year=2025'],
    ['options without a model', '/api/vehicles/options?year=2025&make=Toyota'],
    ['a non-numeric vehicle id', '/api/vehicles/abc'],
    ['an exponent vehicle id', '/api/vehicles/1e3'],
    ['a hex vehicle id', '/api/vehicles/0x10'],
  ])('%s returns 400 and never calls upstream', async (_, path) => {
    const { app, get } = buildApp();

    const response = await request(app).get(path);

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
    expect(get).not.toHaveBeenCalled();
  });

  test('upstream failure returns 503', async () => {
    const { app, get } = buildApp();
    get.mockRejectedValue(
      new AxiosError('timeout of 8000ms exceeded', 'ECONNABORTED'),
    );

    const response = await request(app).get('/api/vehicles/years');

    expect(response.status).toBe(503);
    expect(response.body.success).toBe(false);
  });

  test('an unknown vehicle id returns 404', async () => {
    const { app, get } = buildApp();
    get.mockRejectedValue(
      new AxiosError('Not Found', 'ERR_BAD_REQUEST', undefined, undefined, {
        status: 404,
      } as never),
    );

    const response = await request(app).get('/api/vehicles/99999999');

    expect(response.status).toBe(404);
  });

  test('a 404 from a menu is an upstream failure, not a missing vehicle', async () => {
    const { app, get } = buildApp();
    get.mockRejectedValue(notFoundAxiosError());

    const response = await request(app).get('/api/vehicles/makes?year=2020');

    expect(response.status).toBe(503);
  });

  test('a 404 from the fuel prices is an upstream failure', async () => {
    const { app, get } = buildApp();
    get.mockRejectedValue(notFoundAxiosError());

    const response = await request(app).get('/api/fuel-prices');

    expect(response.status).toBe(503);
  });

  test.each([
    ['a blank mpg', { comb08: '' }],
    ['a zero mpg', { comb08: '0' }],
    ['a non-numeric mpg', { comb08: 'n/a' }],
  ])('%s from upstream returns 503', async (_, override) => {
    const { app, get } = buildApp();
    respondWith(get, {
      [`${BASE_URL}/vehicle/48904`]: {
        ...(fixture('vehicle-48904') as object),
        ...override,
      },
    });

    const response = await request(app).get('/api/vehicles/48904');

    expect(response.status).toBe(503);
  });
});
