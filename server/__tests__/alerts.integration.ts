import request from 'supertest';
import type { Express } from 'express';
import { ParksController } from '../src/controllers/parksController.js';
import { createParksRouter } from '../src/routes/parksRouter.js';
import { ParksService } from '../src/services/parksService.js';
import alertsFixture from './fixtures/npsAlerts.json' with { type: 'json' };
import { buildTestApp } from './support/buildTestApp.js';
import { stubAxios, stubParkModel } from './support/stubs.js';

const FIFTEEN_MINUTES_MS = 15 * 60 * 1000;
const apiKey = 'test-key';

describe('Park alerts API', () => {
  let apiClient: ReturnType<typeof stubAxios>['get'];
  let Park: ReturnType<typeof stubParkModel>;
  let clock: number;
  let app: Express;

  beforeEach(() => {
    const npsApi = stubAxios();
    apiClient = npsApi.get;
    Park = stubParkModel();
    clock = 0;
    const service = new ParksService(
      npsApi.client,
      apiKey,
      Park.model,
      () => clock,
    );
    app = buildTestApp({
      parks: createParksRouter(new ParksController(service)),
    });
  });

  test('GET /api/parks/:parkId/alerts maps NPS alerts to ParkAlert', async () => {
    Park.findOne.mockResolvedValue({
      parkId: 'p1',
      npsLink: 'https://www.nps.gov/yose',
    });
    apiClient.mockResolvedValue({ data: alertsFixture });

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
    expect(apiClient).toHaveBeenCalledWith(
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
    apiClient.mockResolvedValue({ data: { total: '0', data: [] } });

    const response = await request(app).get('/api/parks/p1/alerts');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ success: true, data: { alerts: [] } });
  });

  test('returns 404 when the park is not in the DB', async () => {
    Park.findOne.mockResolvedValue(null);

    const response = await request(app).get('/api/parks/missing/alerts');

    expect(response.status).toBe(404);
    expect(response.body.success).toBe(false);
    expect(apiClient).not.toHaveBeenCalled();
  });

  test.each([429, 503])(
    'an NPS %i returns 200 with an empty list, so the itinerary still renders',
    async (status) => {
      Park.findOne.mockResolvedValue({ parkId: 'p1', parkCode: 'zion' });
      apiClient.mockRejectedValue(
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
    apiClient.mockResolvedValue({ data: alertsFixture });

    await request(app).get('/api/parks/p1/alerts');
    clock = FIFTEEN_MINUTES_MS - 1;
    await request(app).get('/api/parks/p1/alerts');
    expect(apiClient).toHaveBeenCalledTimes(1);

    clock = FIFTEEN_MINUTES_MS;
    await request(app).get('/api/parks/p1/alerts');
    expect(apiClient).toHaveBeenCalledTimes(2);

    Park.findOne.mockResolvedValue({ parkId: 'p2', parkCode: 'yose' });
    await request(app).get('/api/parks/p2/alerts');
    expect(apiClient).toHaveBeenCalledTimes(3);
  });
});
