import request from 'supertest';
import { jest } from '@jest/globals';
import { RecentStartsController } from '../src/controllers/recentStartsController.js';
import { createRecentStartsRouter } from '../src/routes/recentStartsRouter.js';
import type { RecentStartsService } from '../src/services/recentStartsService.js';
import { buildTestApp } from './support/buildTestApp.js';

describe('GET /api/geocode/recent-starts', () => {
  test('lists the signed-in user’s recent starts', async () => {
    const places = [{ placeId: 'A', label: 'Denver, CO', lat: 1, lon: 2 }];
    const list = jest
      .fn<RecentStartsService['list']>()
      .mockResolvedValue(places);
    const app = buildTestApp({
      recentStarts: createRecentStartsRouter(
        new RecentStartsController({ list }),
      ),
    });

    const res = await request(app).get('/api/geocode/recent-starts');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ success: true, data: { places } });
    expect(list).toHaveBeenCalledWith('test-user');
  });
});
