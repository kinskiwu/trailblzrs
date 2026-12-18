import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import type { Express } from 'express';
import { ParksController } from '../src/controllers/parksController.js';
import { Park } from '../src/models/parkModel.js';
import { createParksRouter } from '../src/routes/parksRouter.js';
import { ParksCatalog } from '../src/services/parksCatalog.js';
import { ParksService } from '../src/services/parksService.js';
import npsParks from './fixtures/npsParks.json' with { type: 'json' };
import { buildTestApp } from './support/buildTestApp.js';
import {
  silentLogger,
  startParkDatabase,
} from './support/startParkDatabase.js';
import { failingAxios, stubAxios } from './support/stubs.js';

const appOver = (database: Awaited<ReturnType<typeof startParkDatabase>>) =>
  buildTestApp({
    parks: createParksRouter(new ParksController(database.service)),
  });

interface FilterOption {
  value: string;
  count: number;
}

// p-arch has no camping, pets or winter field, p-nowhere has a null winter and p-yose has no camping or pets field; none may match a filter on a field it lacks.
const ENRICHMENT = {
  'p-zion': {
    camping: { campgrounds: 3, rvCapable: 1 },
    pets: { label: 'yes' },
    winter: { share: 0.1, entries: 10 },
  },
  'p-yell': {
    camping: { campgrounds: 2, rvCapable: 2 },
    pets: { label: 'yes' },
    winter: { share: 0.6, entries: 10 },
  },
  'p-glac': {
    camping: { campgrounds: 1, rvCapable: 0 },
    pets: { label: 'limited' },
    winter: { share: 1, entries: 1 },
  },
  'p-yose': {
    activities: ['Snowshoeing'],
    winter: { share: 0.2, entries: 10 },
  },
  'p-arch': { activities: ['Hiking', 'Stargazing', 'Skiing'] },
  'p-nowhere': { activities: ['Hiking', 'Skiing'], winter: null },
};

describe('Parks API on the NPS fixture', () => {
  let database: Awaited<ReturnType<typeof startParkDatabase>>;
  let app: Express;

  beforeAll(async () => {
    database = await startParkDatabase();
    await database.syncFixture();
    await Promise.all(
      Object.entries(ENRICHMENT).map(([parkId, fields]) =>
        database.parkModel.collection.updateOne({ parkId }, { $set: fields }),
      ),
    );
    app = appOver(database);
  });

  afterAll(() => database.stop());

  const optionCount = (
    response: request.Response,
    dimension: string,
    value: string,
  ) =>
    response.body.data.options[dimension].find(
      (option: FilterOption) => option.value === value,
    ).count;

  test('GET /api/parks pages the stored parks by name without calling NPS', async () => {
    const response = await request(app).get('/api/parks?page=2&limit=2');

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.total).toBe(npsParks.data.length);
    expect(
      response.body.data.parks.map((park: { name: string }) => park.name),
    ).toEqual(['Glacier National Park', 'Yellowstone National Park']);
    expect(database.npsForAlerts.get).not.toHaveBeenCalled();
  });

  test.each([
    ['limit=2', 2],
    ['limit=0', 1],
    ['limit=-1', 1],
    ['', 6],
  ])('GET /api/parks?%s returns %i parks', async (query, count) => {
    const response = await request(app).get(`/api/parks?${query}`);

    expect(response.status).toBe(200);
    expect(response.body.data.parks).toHaveLength(count);
  });

  test('GET /api/parks?q= searches names case-insensitively across the catalog', async () => {
    const response = await request(app).get('/api/parks?q=yose');

    expect(response.status).toBe(200);
    expect(response.body.data.parks).toHaveLength(1);
    expect(response.body.data.parks[0]).toMatchObject({
      parkId: 'p-yose',
      name: 'Yosemite National Park',
    });
  });

  test("GET /api/parks?q= with regex characters returns an array, never a 500 (St. Mary's ()", async () => {
    const response = await request(app).get(
      `/api/parks?q=${encodeURIComponent("St. Mary's (")}`,
    );

    expect(response.status).toBe(200);
    expect(response.body.data.parks).toEqual([]);
  });

  test('GET /api/parks?state= matches any state in the NPS states list', async () => {
    const response = await request(app).get('/api/parks?state=mt');

    expect(
      response.body.data.parks.map((park: { parkId: string }) => park.parkId),
    ).toEqual(['p-glac', 'p-yell']);
  });

  test('GET /api/parks/pins?state=UT returns every UT park with numeric lat and lon', async () => {
    const response = await request(app).get('/api/parks/pins?state=UT');

    expect(response.status).toBe(200);
    expect(response.body.data.pins).toEqual([
      {
        parkId: 'p-arch',
        name: 'Arches National Park',
        lat: 38.6582,
        lon: -109.5703,
      },
      {
        parkId: 'p-zion',
        name: 'Zion National Park',
        lat: 37.29839254,
        lon: -113.0265138,
      },
    ]);
  });

  test('GET /api/parks?ids= returns the stored parks for those ids', async () => {
    const response = await request(app).get('/api/parks?ids=p-yose, p-zion,');

    expect(response.status).toBe(200);
    expect(
      response.body.data.parks.map((park: { parkId: string }) => park.parkId),
    ).toEqual(['p-yose', 'p-zion']);
  });

  test.each([
    ['type=national-park&state=UT,MT', 4, {}],
    ['act=Stargazing', 2, {}],
    ['scene=lakes', 2, {}],
    ['type=national-park&free=1', 1, {}],
    ['q=zion', 1, {}],
    ['camp=any', 3, {}],
    ['camp=rv', 2, {}],
    ['pets=1', 2, {}],
    ['winter=1', 2, { 'winter:1': 2 }],
    ['camp=any&pets=1&winter=1', 1, {}],
    [
      'camp=rv&pets=1',
      2,
      { 'camp:any': 2, 'camp:rv': 2, 'pets:1': 2, 'winter:1': 1 },
    ],
  ])(
    'list total, pins length and filter options total agree for %s',
    async (query, expected, optionCounts) => {
      const [list, pins, filters] = await Promise.all(
        ['/api/parks', '/api/parks/pins', '/api/parks/filters'].map((path) =>
          request(app).get(`${path}?${query}`),
        ),
      );

      expect(list.body.data.total).toBe(expected);
      expect(pins.body.data.pins).toHaveLength(expected);
      expect(filters.body.data.total).toBe(expected);
      Object.entries(optionCounts).forEach(([key, count]) => {
        const [dimension, value] = key.split(':');
        expect(optionCount(filters, dimension, value)).toBe(count);
      });
    },
  );

  test.each(['camp=any', 'camp=rv', 'pets=1', 'winter=1'])(
    'p-arch (no camping, pets or winter) and p-nowhere (null winter), both with a snow activity, are in none of the results for %s',
    async (query) => {
      const [list, pins] = await Promise.all(
        ['/api/parks', '/api/parks/pins'].map((path) =>
          request(app).get(`${path}?${query}`),
        ),
      );

      const parkIds = [...list.body.data.parks, ...pins.body.data.pins].map(
        (park: { parkId: string }) => park.parkId,
      );
      expect(parkIds).not.toContain('p-arch');
      expect(parkIds).not.toContain('p-nowhere');
    },
  );

  test('GET /api/parks/filters keeps the first state counted after a second is picked', async () => {
    const utah = await request(app).get('/api/parks/filters?state=UT');
    const utahAndMontana = await request(app).get(
      '/api/parks/filters?state=UT,MT',
    );

    expect(utah.body.data.total).toBe(3);
    expect(utahAndMontana.body.data.total).toBe(5);
    expect(optionCount(utah, 'state', 'UT')).toBe(3);
    expect(optionCount(utahAndMontana, 'state', 'UT')).toBe(3);
    expect(optionCount(utahAndMontana, 'state', 'MT')).toBe(2);
    expect(optionCount(utah, 'type', 'national-park')).toBe(2);
    expect(optionCount(utah, 'type', 'historic')).toBe(1);
    expect(optionCount(utah, 'type', 'river-trail')).toBe(0);
  });

  test.each([
    'ids=,',
    'ids=yose&ids=zion',
    'q=a&q=b',
    'sort=popular',
    'sort=name&sort=activities',
    'sort=nearest',
    'sort=nearest&lat=40',
    'sort=nearest&lat=abc&lon=1',
    'sort=nearest&lat=91&lon=0',
    'sort=nearest&lat=0&lon=181',
    'sort=nearest&lat=1&lat=2&lon=3',
    'state=ZZ',
    'type=volcano',
    'scene=swamp',
    'free=2',
    'act=a,b,c,d,e,f,g,h,i',
  ])('GET /api/parks?%s is a 400', async (query) => {
    const response = await request(app).get(`/api/parks?${query}`);

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
  });

  test.each(['/api/parks/pins', '/api/parks/filters'])(
    'GET %s?type=volcano is a 400 naming the allowed types',
    async (path) => {
      const response = await request(app).get(`${path}?type=volcano`);

      expect(response.status).toBe(400);
      expect(response.body.message).toContain('national-park');
    },
  );

  test('GET /api/parks?limit=500 clamps the page to 24 parks', async () => {
    await database.parkModel.insertMany(
      Array.from({ length: 30 }, (_, i) => ({
        parkId: `p-filler-${i}`,
        name: `Filler ${i}`,
      })),
    );

    try {
      const response = await request(app).get('/api/parks?limit=500');

      expect(response.body.data.parks).toHaveLength(24);
    } finally {
      await database.parkModel.deleteMany({ parkId: /^p-filler-/ });
    }
  });

  test('a row from before the filter fields existed fails each new filter, then the catalog resyncs it', async () => {
    await database.parkModel.collection.updateOne(
      { parkId: 'p-yose' },
      { $unset: { topics: '', designationGroup: '', entranceFeeMin: '' } },
    );

    const options = await request(app).get('/api/parks/filters?state=CA');
    const failed = await Promise.all(
      ['type=national-park', 'scene=mountains', 'free=1'].map((filter) =>
        request(app).get(`/api/parks?state=CA&${filter}`),
      ),
    );
    const nps = stubAxios({
      'https://developer.nps.gov/api/v1/parks': npsParks,
    });
    const catalog = new ParksCatalog(
      nps.client,
      'test-key',
      database.parkModel,
      () => Date.now(),
      silentLogger,
    );
    const stale = await catalog.isStale();
    await catalog.sync();
    const resynced = await database.parkModel.collection.findOne({
      parkId: 'p-yose',
    });

    expect(options.status).toBe(200);
    expect(options.body.data.total).toBe(1);
    expect(failed.map(({ body }) => body.data.total)).toEqual([0, 0, 0]);
    expect(stale).toBe(true);
    expect(resynced).toMatchObject({ designationGroup: 'national-park' });
  });
});

describe('Parks API on an empty catalog with NPS down', () => {
  let database: Awaited<ReturnType<typeof startParkDatabase>>;
  let app: Express;

  beforeAll(async () => {
    database = await startParkDatabase();
    app = appOver(database);
    await new ParksCatalog(
      failingAxios(new Error('NPS down')).client,
      'test-key',
      database.parkModel,
      () => 0,
      silentLogger,
    )
      .sync()
      .catch(() => undefined);
  });

  afterAll(() => database.stop());

  test.each(['/api/parks', '/api/parks/pins', '/api/parks/filters'])(
    'GET %s is a 503 with the JSON envelope',
    async (path) => {
      const response = await request(app).get(path);

      expect(response.status).toBe(503);
      expect(response.body).toEqual({
        success: false,
        message: 'Service unavailable',
        details: 'NPS',
      });
    },
  );
});

describe('Parks API sorted by most activities', () => {
  let mongod: MongoMemoryServer;
  let connection: mongoose.Connection;
  let app: Express;

  const park = (name: string, activityCount: number) => ({
    parkId: `p-${name.toLowerCase()}`,
    name,
    states: ['UT'],
    activities: Array.from({ length: activityCount }, (_, i) => `a${i}`),
  });

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    connection = await mongoose.createConnection(mongod.getUri()).asPromise();
    const parkModel = connection.model('Park', Park.schema);
    await parkModel.insertMany([
      park('Arches', 1),
      park('Bryce', 3),
      park('Capitol', 3),
      park('Denali', 0),
      park('Everglades', 5),
    ]);
    await parkModel.collection.insertOne({
      parkId: 'p-glacier',
      name: 'Glacier',
    });
    const service = new ParksService(
      stubAxios().client,
      'test-key',
      parkModel,
      () => 0,
    );
    app = buildTestApp({
      parks: createParksRouter(new ParksController(service)),
    });
  });

  afterAll(async () => {
    await connection.close();
    await mongod.stop();
  });

  test.each([
    [1, ['Everglades', 'Bryce']],
    [2, ['Capitol', 'Arches']],
    [3, ['Denali', 'Glacier']],
  ])(
    'GET /api/parks?sort=activities&page=%i pages the whole catalog, most activities first',
    async (page, names) => {
      const response = await request(app).get(
        `/api/parks?sort=activities&limit=2&page=${page}`,
      );

      expect(response.status).toBe(200);
      expect(response.body.data.total).toBe(6);
      expect(
        response.body.data.parks.map((found: { name: string }) => found.name),
      ).toEqual(names);
      expect(response.body.data.parks[0]).not.toHaveProperty('activityCount');
    },
  );
});

describe('Parks API sorted by nearest', () => {
  let mongod: MongoMemoryServer;
  let connection: mongoose.Connection;
  let app: Express;

  const park = (name: string, latitude: number, longitude: number) => ({
    parkId: `p-${name.toLowerCase()}`,
    name,
    geolocation: { latitude, longitude },
  });

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    connection = await mongoose.createConnection(mongod.getUri()).asPromise();
    const parkModel = connection.model('Park', Park.schema);
    await parkModel.insertMany([
      park('Yellowstone', 44.6, -110.55),
      park('Zion', 37.3, -113.03),
      park('Arches', 38.66, -109.57),
      { parkId: 'p-nowhere', name: 'Nowhere' },
      { parkId: 'p-nullcoords', name: 'Nullcoords', geolocation: {} },
    ]);
    app = buildTestApp({
      parks: createParksRouter(
        new ParksController(
          new ParksService(stubAxios().client, 'test-key', parkModel, () => 0),
        ),
      ),
    });
  });

  afterAll(async () => {
    await connection.close();
    await mongod.stop();
  });

  const nearest = (point: string, page: number) =>
    request(app).get(`/api/parks?sort=nearest&${point}&limit=2&page=${page}`);

  test.each([
    [1, ['Arches', 'Zion']],
    [2, ['Yellowstone', 'Nowhere']],
    [3, ['Nullcoords']],
  ])(
    'GET /api/parks?sort=nearest&page=%i pages the whole catalog, nearest first and parks without coordinates last',
    async (page, names) => {
      const response = await nearest('lat=38.66&lon=-109.57', page);

      expect(response.status).toBe(200);
      expect(response.body.data.total).toBe(5);
      expect(
        response.body.data.parks.map((found: { name: string }) => found.name),
      ).toEqual(names);
    },
  );

  test('gives each park its straight-line distance in miles, and none to a park without coordinates', async () => {
    const first = await nearest('lat=38.66&lon=-109.57', 1);
    const second = await nearest('lat=38.66&lon=-109.57', 2);

    const [arches, zion] = first.body.data.parks;
    const [yellowstone, nowhere] = second.body.data.parks;
    expect(arches.distanceMiles).toBe(0);
    expect(zion.distanceMiles).toBeCloseTo(210.54, 1);
    expect(yellowstone.distanceMiles).toBeCloseTo(413.51, 1);
    expect(nowhere).not.toHaveProperty('distanceMiles');
  });

  test('rounds the coordinates to two decimals before measuring', async () => {
    const exact = await nearest('lat=38.66&lon=-109.57', 1);
    const precise = await nearest('lat=38.6649&lon=-109.5651', 1);

    expect(precise.body.data.parks).toEqual(exact.body.data.parks);
  });

  test('does not repeat the coordinates in a 400', async () => {
    const response = await request(app).get(
      '/api/parks?sort=nearest&lat=38.66&lon=-209.57',
    );

    expect(response.status).toBe(400);
    expect(JSON.stringify(response.body)).not.toMatch(/38\.66|209\.57/);
  });

  test('tells the browser not to cache a nearest response, and caches nothing special for others', async () => {
    const nearestResponse = await nearest('lat=38.66&lon=-109.57', 1);
    const nameResponse = await request(app).get('/api/parks?sort=name');

    expect(nearestResponse.headers['cache-control']).toBe('no-store');
    expect(nameResponse.headers['cache-control']).toBeUndefined();
  });

  test('sends no distance when the sort is not nearest', async () => {
    const response = await request(app).get('/api/parks?sort=name&limit=5');

    expect(response.body.data.parks[0]).not.toHaveProperty('distanceMiles');
  });
});

describe('Parks API filtered by state', () => {
  let mongod: MongoMemoryServer;
  let connection: mongoose.Connection;
  let app: Express;

  const park = (name: string, state: string, states: string[]) => ({
    parkId: `p-${name.toLowerCase().replaceAll(' ', '-')}`,
    name,
    state,
    states,
  });

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    connection = await mongoose.createConnection(mongod.getUri()).asPromise();
    const parkModel = connection.model('Park', Park.schema);
    await parkModel.insertMany([
      park('Butterfield Trail', 'NM', [
        'MO',
        'AR',
        'OK',
        'TX',
        'NM',
        'AZ',
        'CA',
      ]),
      park('Yosemite', 'CA', ['CA']),
      park('White Sands', 'NM', ['NM']),
      park('Arlington House', 'VA', ['DC']),
      park('Wolf Trap', 'VA', ['VA']),
    ]);
    const service = new ParksService(
      stubAxios().client,
      'test-key',
      parkModel,
      () => 0,
    );
    app = buildTestApp({
      parks: createParksRouter(new ParksController(service)),
    });
  });

  afterAll(async () => {
    await connection.close();
    await mongod.stop();
  });

  test.each([
    ['ca', 'name', ['Butterfield Trail', 'Yosemite']],
    ['CA', 'activities', ['Butterfield Trail', 'Yosemite']],
    ['NM', 'name', ['Butterfield Trail', 'White Sands']],
    ['dc', 'name', ['Arlington House']],
    ['VA', 'name', ['Wolf Trap']],
    ['GU', 'name', []],
  ])(
    'GET /api/parks?state=%s&sort=%s returns exactly the parks whose states list it',
    async (state, sort, names) => {
      const response = await request(app).get(
        `/api/parks?state=${state}&sort=${sort}&limit=24`,
      );

      expect(response.status).toBe(200);
      expect(response.body.data.total).toBe(names.length);
      expect(
        response.body.data.parks
          .map((found: { name: string }) => found.name)
          .sort(),
      ).toEqual(names);
    },
  );
});
