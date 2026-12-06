import { inspect } from 'node:util';
import request from 'supertest';
import express from 'express';
import { jest } from '@jest/globals';
import type { Router } from 'express';
import './setup.js';

let parksRouter: Router;
let ParksService: typeof import('../src/services/parksService.js').ParksService;
let forecastRouter: Router;
let ForecastService: typeof import('../src/services/forecastService.js').ForecastService;
let Park: typeof import('./setup.js').Park;
let originalConsoleError: typeof console.error;

beforeAll(async () => {
  // Import all needed modules
  const parksRouterModule = await import('../src/routes/parksRouter.js');
  const parksServiceModule = await import('../src/services/parksService.js');
  const forecastRouterModule = await import('../src/routes/forecastRouter.js');
  const forecastServiceModule = await import(
    '../src/services/forecastService.js'
  );
  const setupModule = await import('./setup.js');

  parksRouter = parksRouterModule.default;
  ParksService = parksServiceModule.ParksService;
  forecastRouter = forecastRouterModule.default;
  ForecastService = forecastServiceModule.ForecastService;
  Park = setupModule.Park;

  // Store original console.error to restore it after tests
  originalConsoleError = console.error;
});

afterAll(() => {
  // Restore original console behavior
  console.error = originalConsoleError;
});

// Create app
const app = express();
app.use(express.json());

describe('External API Resilience', () => {
  beforeEach(() => {
    // Suppress console errors during tests
    console.error = jest.fn();

    // Remove any previously mounted routers to avoid test interference
    const expressApp = app as unknown as {
      _router: { stack: { name: string }[] };
    };
    expressApp._router.stack = expressApp._router.stack.filter(
      (layer) => layer.name !== 'router',
    );

    jest.clearAllMocks();
  });

  describe('Parks API', () => {
    beforeEach(() => {
      app.use('/api/parks', parksRouter);
    });

    test('handles generic API error', async () => {
      jest.spyOn(ParksService.prototype, 'getParks').mockImplementation(() => {
        throw new Error('API Error');
      });
      const response = await request(app).get('/api/parks');

      expect(response.status).toBe(500);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain('Failed to fetch parks');
    });

    test('keeps the API key out of the error log', async () => {
      jest.restoreAllMocks();
      const apiKey = 'secret-nps-key';
      const failingClient = {
        get: async () => {
          throw Object.assign(
            new Error('Request failed with status code 429'),
            {
              config: { params: { api_key: apiKey } },
            },
          );
        },
      } as unknown as ConstructorParameters<typeof ParksService>[0];

      await expect(
        new ParksService(failingClient, apiKey).getParks(),
      ).rejects.toThrow('Failed to fetch parks');

      const logged = inspect((console.error as jest.Mock).mock.calls, {
        depth: null,
      });
      expect(logged).not.toContain(apiKey);
    });

    test('handles timeout error', async () => {
      // Simulate a network timeout error with specific error code
      jest.spyOn(ParksService.prototype, 'getParks').mockImplementation(() => {
        throw Object.assign(new Error('Request timed out'), {
          code: 'ETIMEDOUT', // timeout error code
        });
      });

      const response = await request(app).get('/api/parks');

      expect(response.status).toBe(500);
      expect(response.body.success).toBe(false);
    });

    test('handles network error', async () => {
      // Simulate DNS resolution failure
      jest.spyOn(ParksService.prototype, 'getParks').mockImplementation(() => {
        throw Object.assign(new Error('Network Error'), {
          code: 'ENOTFOUND', // DNS lookup failure code
        });
      });

      const response = await request(app).get('/api/parks');

      expect(response.status).toBe(500);
      expect(response.body.success).toBe(false);
    });
  });

  describe('Forecast API', () => {
    beforeEach(() => {
      app.use('/api/forecast', forecastRouter);

      // Mock successful park lookup for most tests
      Park.findOne.mockResolvedValue({
        parkId: 'test-park',
        geolocation: {
          latitude: 35.6,
          longitude: -120.7,
        },
      });
    });

    test('handles missing required parameters', async () => {
      // Test parameter validation by omitting required query params
      const response = await request(app).get('/api/forecast');

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain('required');
    });

    test('handles NWS API error', async () => {
      // Force National Weather Service API call to fail
      jest
        .spyOn(ForecastService.prototype, 'getForecastFromNWSApi')
        .mockImplementation(() => {
          throw new Error('NWS API Error');
        });

      const response = await request(app).get(
        '/api/forecast?parkId=test-park&visitDate=2025-05-01',
      );

      expect(response.status).toBe(500);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain('Failed to fetch forecast data');
    });

    test('handles missing park error', async () => {
      // Override park lookup to return null (park not found)
      Park.findOne.mockResolvedValue(null);

      const response = await request(app).get(
        '/api/forecast?parkId=nonexistent&visitDate=2025-05-01',
      );

      expect(response.status).toBe(500);
      expect(response.body.success).toBe(false);
    });
  });
});
