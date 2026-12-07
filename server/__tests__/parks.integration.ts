import request from 'supertest';
import { ParksController } from '../src/controllers/parksController.js';
import { createParksRouter } from '../src/routes/parksRouter.js';
import { ParksService } from '../src/services/parksService.js';
import { buildTestApp } from './support/buildTestApp.js';
import { failingAxios, stubAxios, stubParkModel } from './support/stubs.js';

const NPS_PARKS_URL = 'https://developer.nps.gov/api/v1/parks';

const appWith = (
  npsApi: Pick<ReturnType<typeof stubAxios>, 'get' | 'client'>,
  stored: unknown[] = [],
) => {
  const parkModel = stubParkModel(stored);
  const service = new ParksService(
    npsApi.client,
    'test-key',
    parkModel.model,
    () => 0,
  );
  const app = buildTestApp({
    parks: createParksRouter(new ParksController(service)),
  });
  return { app, npsApi, parkModel };
};

describe('Parks API', () => {
  test('GET /api/parks returns parks', async () => {
    const { app } = appWith(
      stubAxios({
        [NPS_PARKS_URL]: {
          data: [
            {
              id: '1',
              fullName: 'Mock Park',
              images: [{ url: 'img.jpg' }],
              addresses: [{ stateCode: 'TS' }],
            },
          ],
        },
      }),
    );

    const response = await request(app).get('/api/parks');

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.parks).toHaveLength(1);
    expect(response.body.data.parks[0]).toMatchObject({
      parkId: '1',
      name: 'Mock Park',
    });
  });

  test('GET /api/parks?ids= returns the stored parks for those ids without calling NPS', async () => {
    const stored = [
      { parkId: 'yose', name: 'Yosemite', geolocation: { latitude: 37.8 } },
    ];
    const { app, npsApi, parkModel } = appWith(stubAxios(), stored);

    const response = await request(app).get('/api/parks?ids=yose, zion,');

    expect(response.status).toBe(200);
    expect(parkModel.find).toHaveBeenCalledWith({
      parkId: { $in: ['yose', 'zion'] },
    });
    expect(response.body.data.parks).toEqual(stored);
    expect(npsApi.get).not.toHaveBeenCalled();
  });

  test.each(['ids=,', 'ids=yose&ids=zion'])(
    'GET /api/parks?%s is a 400',
    async (query) => {
      const { app } = appWith(stubAxios());

      const response = await request(app).get(`/api/parks?${query}`);

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    },
  );

  test('GET /api/parks handles API failure', async () => {
    const { app } = appWith(failingAxios(new Error('API down')));

    const response = await request(app).get('/api/parks');

    expect(response.status).toBe(500);
    expect(response.body.success).toBe(false);
  });
});
