import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import type { Express } from 'express';
import { ParksController } from '../src/controllers/parksController.js';
import { Park } from '../src/models/parkSchema.js';
import { createParksRouter } from '../src/routes/parksRouter.js';
import { ParksCatalog } from '../src/services/parksCatalog.js';
import { ParksService } from '../src/services/parksService.js';
import npsParks from './fixtures/npsParks.json' with { type: 'json' };
import { buildTestApp } from './support/buildTestApp.js';
import { fakeParkCollection } from './support/parkCollection.js';
import { failingAxios, stubAxios } from './support/stubs.js';

const NPS_PARKS_URL = 'https://developer.nps.gov/api/v1/parks';

const appWith = async (npsApi: ReturnType<typeof stubAxios>) => {
  const parkCollection = fakeParkCollection();
  const catalog = new ParksCatalog(
    npsApi.client,
    'test-key',
    parkCollection.model,
    () => 0,
  );
  await catalog.syncIfStale().catch(() => undefined);
  const npsForAlerts = stubAxios();
  const service = new ParksService(
    npsForAlerts.client,
    'test-key',
    parkCollection.model,
    () => 0,
  );
  const app = buildTestApp({
    parks: createParksRouter(new ParksController(service)),
  });
  return { app, parkCollection, npsForAlerts };
};

const seededApp = () => appWith(stubAxios({ [NPS_PARKS_URL]: npsParks }));

describe('Parks API', () => {
  test('GET /api/parks pages the stored parks by name without calling NPS', async () => {
    const { app, npsForAlerts } = await seededApp();

    const response = await request(app).get('/api/parks?page=2&limit=2');

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.total).toBe(npsParks.data.length);
    expect(
      response.body.data.parks.map((park: { name: string }) => park.name),
    ).toEqual(['Glacier National Park', 'Yellowstone National Park']);
    expect(npsForAlerts.get).not.toHaveBeenCalled();
  });

  test.each([
    ['limit=500', 24],
    ['limit=0', 1],
    ['limit=-1', 1],
    ['', 6],
  ])('GET /api/parks?%s passes limit %i to the model', async (query, limit) => {
    const { app, parkCollection } = await seededApp();

    const response = await request(app).get(`/api/parks?${query}`);

    expect(response.status).toBe(200);
    expect(parkCollection.find.mock.calls[0][2]).toMatchObject({ limit });
  });

  test('GET /api/parks?q= searches names case-insensitively across the catalog', async () => {
    const { app } = await seededApp();

    const response = await request(app).get('/api/parks?q=yose');

    expect(response.status).toBe(200);
    expect(response.body.data.parks).toHaveLength(1);
    expect(response.body.data.parks[0]).toMatchObject({
      parkId: 'p-yose',
      name: 'Yosemite National Park',
    });
  });

  test("GET /api/parks?q= with regex characters returns an array, never a 500 (St. Mary's ()", async () => {
    const { app } = await seededApp();

    const response = await request(app).get(
      `/api/parks?q=${encodeURIComponent("St. Mary's (")}`,
    );

    expect(response.status).toBe(200);
    expect(response.body.data.parks).toEqual([]);
  });

  test('GET /api/parks?state= matches any state in the NPS states list', async () => {
    const { app } = await seededApp();

    const response = await request(app).get('/api/parks?state=mt');

    expect(
      response.body.data.parks.map((park: { parkId: string }) => park.parkId),
    ).toEqual(['p-glac', 'p-yell']);
  });

  test('GET /api/parks/pins?state=UT returns every UT park with numeric lat and lon', async () => {
    const { app } = await seededApp();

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
    const { app, parkCollection } = await seededApp();

    const response = await request(app).get('/api/parks?ids=p-yose, p-zion,');

    expect(response.status).toBe(200);
    expect(parkCollection.find).toHaveBeenLastCalledWith({
      parkId: { $in: ['p-yose', 'p-zion'] },
    });
    expect(
      response.body.data.parks.map((park: { parkId: string }) => park.parkId),
    ).toEqual(['p-yose', 'p-zion']);
  });

  test.each([
    'ids=,',
    'ids=yose&ids=zion',
    'q=a&q=b',
    'sort=popular',
    'sort=name&sort=activities',
  ])('GET /api/parks?%s is a 400', async (query) => {
    const { app } = await seededApp();

    const response = await request(app).get(`/api/parks?${query}`);

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
  });

  test.each(['/api/parks', '/api/parks/pins'])(
    'GET %s is a 503 with the JSON envelope when the catalog is empty and NPS is down',
    async (path) => {
      const { app } = await appWith(failingAxios(new Error('NPS down')));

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
    ['ZZ', 'name', []],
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
