import { inspect } from 'node:util';
import request from 'supertest';
import { jest } from '@jest/globals';
import { ForecastController } from '../src/controllers/forecastController.js';
import { ParksController } from '../src/controllers/parksController.js';
import { createForecastRouter } from '../src/routes/forecastRouter.js';
import { createParksRouter } from '../src/routes/parksRouter.js';
import { ForecastService } from '../src/services/forecastService.js';
import { ParksService } from '../src/services/parksService.js';
import { buildTestApp } from './support/buildTestApp.js';
import { failingAxios, stubParkModel } from './support/stubs.js';

const apiKey = 'secret-nps-key';
let consoleError: jest.SpiedFunction<typeof console.error>;

beforeEach(() => {
  consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  consoleError.mockRestore();
});

const parksAppFailingWith = (error: Error) => {
  const service = new ParksService(
    failingAxios(error).client,
    apiKey,
    stubParkModel().model,
    () => 0,
  );
  return buildTestApp({
    parks: createParksRouter(new ParksController(service)),
  });
};

const forecastApp = (park: unknown, error = new Error('NWS API Error')) => {
  const service = new ForecastService(
    failingAxios(error).client,
    stubParkModel([], park).model,
  );
  return buildTestApp({
    forecast: createForecastRouter(new ForecastController(service)),
  });
};

describe('External API Resilience', () => {
  describe('Parks API', () => {
    test('handles generic API error', async () => {
      const response = await request(
        parksAppFailingWith(new Error('API Error')),
      ).get('/api/parks');

      expect(response.status).toBe(500);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe('Something went wrong');
      expect(response.body.details).toBeNull();
    });

    test('keeps the API key out of the error log', async () => {
      const error = Object.assign(
        new Error('Request failed with status code 429'),
        { config: { params: { api_key: apiKey } } },
      );

      await request(parksAppFailingWith(error)).get('/api/parks');

      const logged = inspect(consoleError.mock.calls, { depth: null });
      expect(consoleError).toHaveBeenCalled();
      expect(logged).not.toContain(apiKey);
    });

    test.each([
      ['timeout', 'Request timed out', 'ETIMEDOUT'],
      ['network', 'Network Error', 'ENOTFOUND'],
    ])('handles %s error', async (_, message, code) => {
      const response = await request(
        parksAppFailingWith(Object.assign(new Error(message), { code })),
      ).get('/api/parks');

      expect(response.status).toBe(500);
      expect(response.body.success).toBe(false);
    });
  });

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

      expect(response.status).toBe(500);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe('Something went wrong');
      expect(response.body.details).toBeNull();
    });

    test('handles missing park error', async () => {
      const response = await request(forecastApp(null)).get(
        '/api/forecast?parkId=nonexistent&visitDate=2025-05-01',
      );

      expect(response.status).toBe(500);
      expect(response.body.success).toBe(false);
    });
  });
});
