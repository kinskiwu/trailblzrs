import request from 'supertest';
import express from 'express';
import { jest } from '@jest/globals';
import type { Router } from 'express';
import { mockAxios } from './setup.js';

let parksRouter: Router;
let ParksService: typeof import('../src/services/parksService.js').ParksService;

beforeAll(async () => {
  // Import router and service modules
  const routerModule = await import('../src/routes/parksRouter.js');
  const serviceModule = await import('../src/services/parksService.js');

  parksRouter = routerModule.default;
  ParksService = serviceModule.ParksService;
});

// Create app
const app = express();
app.use(express.json());

describe('Parks API', () => {
  let axiosMock: ReturnType<typeof mockAxios>;

  beforeEach(() => {
    // Mount parks router for each test
    app.use('/api/parks', parksRouter);

    // Create mock axios instance and inject into service
    axiosMock = mockAxios();
    Object.assign(ParksService.prototype, { apiClient: axiosMock });

    jest.clearAllMocks();
  });

  test('GET /api/parks returns parks', async () => {
    // Mock NPS API response structure with minimal required fields
    axiosMock.get.mockResolvedValue({
      data: {
        data: [
          {
            id: '1',
            fullName: 'Mock Park',
            images: [{ url: 'img.jpg' }],
            addresses: [{ stateCode: 'TS' }],
          },
        ],
      },
    });

    const response = await request(app).get('/api/parks');
    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(Array.isArray(response.body.data.parks)).toBe(true);
  });

  test('GET /api/parks?ids= returns the stored parks for those ids without calling NPS', async () => {
    const stored = [
      { parkId: 'yose', name: 'Yosemite', geolocation: { latitude: 37.8 } },
    ];
    const byIds = jest
      .spyOn(ParksService.prototype, 'getParksByIds')
      .mockResolvedValue(stored as never);

    const response = await request(app).get('/api/parks?ids=yose, zion,');

    expect(response.status).toBe(200);
    expect(byIds).toHaveBeenCalledWith(['yose', 'zion']);
    expect(response.body.data.parks).toEqual(stored);
    expect(axiosMock.get).not.toHaveBeenCalled();
  });

  test.each(['ids=,', 'ids=yose&ids=zion'])(
    'GET /api/parks?%s is a 400',
    async (query) => {
      const response = await request(app).get(`/api/parks?${query}`);

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    },
  );

  test('GET /api/parks handles API failure', async () => {
    // Override entire getParks method to ensure error happens
    jest
      .spyOn(ParksService.prototype, 'getParks')
      .mockRejectedValue(new Error('API down'));

    const response = await request(app).get('/api/parks');
    expect(response.status).toBe(500);
    expect(response.body.success).toBe(false);
  });
});
