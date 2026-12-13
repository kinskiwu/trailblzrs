import request from 'supertest';
import { jest } from '@jest/globals';
import { LRUCache } from 'lru-cache';
import { ForecastController } from '../src/controllers/forecastController.js';
import { createForecastRouter } from '../src/routes/forecastRouter.js';
import { ForecastService } from '../src/services/forecastService.js';
import { buildTestApp } from './support/buildTestApp.js';
import { failingAxios, stubParkModel } from './support/stubs.js';

let consoleError: jest.SpiedFunction<typeof console.error>;

beforeEach(() => {
  consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  consoleError.mockRestore();
});

const forecastApp = (park: unknown, error = new Error('NWS API Error')) => {
  const service = new ForecastService(
    failingAxios(error).client,
    stubParkModel([], park).model,
    new LRUCache({ max: 500 }),
  );
  return buildTestApp({
    forecast: createForecastRouter(new ForecastController(service)),
  });
};

describe('External API Resilience', () => {
  describe('Forecast API', () => {
    const park = {
      parkId: 'test-park',
      geolocation: { latitude: 35.6, longitude: -120.7 },
    };

    test('handles missing required parameters', async () => {
      const response = await request(forecastApp(park)).get('/api/forecast');

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain('required');
    });

    test('handles NWS API error', async () => {
      const response = await request(forecastApp(park)).get(
        '/api/forecast?parkId=test-park&visitDate=2025-05-01',
      );

      expect(response.status).toBe(503);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe('Service unavailable');
      expect(response.body.details).toBe('Failed to fetch forecast data');
    });

    test('handles missing park error', async () => {
      const response = await request(forecastApp(null)).get(
        '/api/forecast?parkId=nonexistent&visitDate=2025-05-01',
      );

      expect(response.status).toBe(404);
      expect(response.body.success).toBe(false);
    });
  });
});
