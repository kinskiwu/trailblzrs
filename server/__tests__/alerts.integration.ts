import request from 'supertest';
import express from 'express';
import type { Express } from 'express';
import { mockAxios, Park } from './setup.js';
import alertsFixture from './fixtures/npsAlerts.json' with { type: 'json' };

const FIFTEEN_MINUTES_MS = 15 * 60 * 1000;
const apiKey = 'test-key';

let ParksService: typeof import('../src/services/parksService.js').ParksService;
let ParksController: typeof import('../src/controllers/parksController.js').ParksController;
let createParksRouter: typeof import('../src/routes/parksRouter.js').createParksRouter;

beforeAll(async () => {
  ({ ParksService } = await import('../src/services/parksService.js'));
  ({ ParksController } = await import('../src/controllers/parksController.js'));
  ({ createParksRouter } = await import('../src/routes/parksRouter.js'));
});

describe('Park alerts API', () => {
  let apiClient: ReturnType<typeof mockAxios>;
  let clock: number;
  let app: Express;

  beforeEach(() => {
    apiClient = mockAxios();
    clock = 0;
    Park.findOne.mockReset();
    const service = new ParksService(
      apiClient as never,
      apiKey,
      Park as never,
      () => clock,
    );
    app = express();
    app.use('/api/parks', createParksRouter(new ParksController(service)));
  });

  test('GET /api/parks/:parkId/alerts maps NPS alerts to ParkAlert', async () => {
    Park.findOne.mockResolvedValue({
      parkId: 'p1',
      npsLink: 'https://www.nps.gov/yose',
    });
    apiClient.get.mockResolvedValue({ data: alertsFixture });

    const response = await request(app).get('/api/parks/p1/alerts');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      success: true,
      data: {
        alerts: [
          {
            id: 'A1B2C3D4-0001',
            title: 'Tioga Road closed for the season',
            description:
              'Tioga Road (Highway 120) is closed to vehicles until spring.',
            category: 'Park Closure',
            url: 'https://www.nps.gov/yose/planyourvisit/conditions.htm',
            lastIndexedDate: '2026-12-01 09:30:00.0',
          },
          {
            id: 'A1B2C3D4-0002',
            title: 'Chains required on Wawona Road',
            description: 'Carry tire chains from November through April.',
            category: 'Caution',
            url: '',
            lastIndexedDate: '2026-12-03 14:05:00.0',
          },
        ],
      },
    });
    expect(apiClient.get).toHaveBeenCalledWith(
      'https://developer.nps.gov/api/v1/alerts',
      {
        params: { parkCode: 'yose' },
        headers: { 'X-Api-Key': apiKey },
        timeout: expect.any(Number),
      },
    );
  });

  test('returns an empty list when the park has no alerts', async () => {
    Park.findOne.mockResolvedValue({ parkId: 'p1', parkCode: 'zion' });
    apiClient.get.mockResolvedValue({ data: { total: '0', data: [] } });

    const response = await request(app).get('/api/parks/p1/alerts');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ success: true, data: { alerts: [] } });
  });

  test('returns 404 when the park is not in the DB', async () => {
    Park.findOne.mockResolvedValue(null);

    const response = await request(app).get('/api/parks/missing/alerts');

    expect(response.status).toBe(404);
    expect(response.body.success).toBe(false);
    expect(apiClient.get).not.toHaveBeenCalled();
  });

  test.each([429, 503])(
    'an NPS %i returns 200 with an empty list, so the itinerary still renders',
    async (status) => {
      Park.findOne.mockResolvedValue({ parkId: 'p1', parkCode: 'zion' });
      apiClient.get.mockRejectedValue(
        Object.assign(new Error(`Request failed with status code ${status}`), {
          response: { status },
        }),
      );

      const response = await request(app).get('/api/parks/p1/alerts');

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ success: true, data: { alerts: [] } });
    },
  );

  test('alerts are cached in memory for 15 minutes per park', async () => {
    Park.findOne.mockResolvedValue({ parkId: 'p1', parkCode: 'zion' });
    apiClient.get.mockResolvedValue({ data: alertsFixture });

    await request(app).get('/api/parks/p1/alerts');
    clock = FIFTEEN_MINUTES_MS - 1;
    await request(app).get('/api/parks/p1/alerts');
    expect(apiClient.get).toHaveBeenCalledTimes(1);

    clock = FIFTEEN_MINUTES_MS;
    await request(app).get('/api/parks/p1/alerts');
    expect(apiClient.get).toHaveBeenCalledTimes(2);

    Park.findOne.mockResolvedValue({ parkId: 'p2', parkCode: 'yose' });
    await request(app).get('/api/parks/p2/alerts');
    expect(apiClient.get).toHaveBeenCalledTimes(3);
  });
});
