import request from 'supertest';
import { ParksController } from '../src/controllers/parksController.js';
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

  test.each(['ids=,', 'ids=yose&ids=zion', 'q=a&q=b'])(
    'GET /api/parks?%s is a 400',
    async (query) => {
      const { app } = await seededApp();

      const response = await request(app).get(`/api/parks?${query}`);

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    },
  );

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
