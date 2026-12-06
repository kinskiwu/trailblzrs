import request from 'supertest';
import express from 'express';
import { jest } from '@jest/globals';
import type { Router } from 'express';

let tripsRouter: Router;
let TripsService: typeof import('../src/services/tripsService.js').TripsService;
let ParksService: typeof import('../src/services/parksService.js').ParksService;
let ForecastService: typeof import('../src/services/forecastService.js').ForecastService;

beforeAll(async () => {
  // Import all required modules
  const routerModule = await import('../src/routes/tripsRouter.js');
  const tripsServiceModule = await import('../src/services/tripsService.js');
  const parksServiceModule = await import('../src/services/parksService.js');
  const forecastServiceModule = await import(
    '../src/services/forecastService.js'
  );

  tripsRouter = routerModule.default;
  TripsService = tripsServiceModule.TripsService;
  ParksService = parksServiceModule.ParksService;
  ForecastService = forecastServiceModule.ForecastService;
});

// Create app
const app = express();
app.use(express.json());

describe('Trips API', () => {
  beforeEach(() => {
    app.use('/api/trips', tripsRouter);
    jest.clearAllMocks();
  });

  test('POST /api/trips creates a new trip', async () => {
    // Create 5 park selections (API requires minimum of 5)
    const parkSelections = Array(5)
      .fill(null)
      .map((_, i) => ({
        parkId: `park-${i}`,
        visitDate: '2025-04-15',
      }));

    // Mock parks service to return data for all requested parks
    jest.spyOn(ParksService.prototype, 'getParksByIds').mockResolvedValue(
      parkSelections.map((selection) => ({
        parkId: selection.parkId,
        name: `Mock Park ${selection.parkId}`,
        state: 'CA',
        npsLink: `https://mock.com/${selection.parkId}`,
        directions: `https://mock.com/${selection.parkId}/directions`,
        geolocation: { latitude: 35, longitude: -120 },
      })) as never,
    );

    // Mock forecast service to return consistent weather data
    jest
      .spyOn(ForecastService.prototype, 'getForecastByParkId')
      .mockResolvedValue({
        high: 75,
        low: 50,
        weather: 'Sunny',
        windSpeed: '5 mph',
        humidity: 40,
        precipitationChance: 10,
        icon: 'https://mock.com/icon.png',
      });

    // Mock trip creation to return a valid trip ID
    jest.spyOn(TripsService.prototype, 'createTrip').mockResolvedValue({
      tripId: 'test-trip-id',
      tripDetails: [],
    } as never);

    const response = await request(app)
      .post('/api/trips')
      .send({ parkSelections });

    expect(response.status).toBe(201);
    expect(response.body.success).toBe(true);
  });

  test('POST /api/trips validates input', async () => {
    // Send only 1 park (min requirement is 5)
    const response = await request(app)
      .post('/api/trips')
      .send({
        parkSelections: [{ parkId: 'park-1', visitDate: '2025-04-15' }],
      });

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
  });

  test('GET /api/trips/:tripId returns a trip', async () => {
    // Mock trip service to return a valid trip
    jest.spyOn(TripsService.prototype, 'getTripById').mockResolvedValue({
      tripId: 'test-trip-id',
      tripDetails: [],
    } as never);

    const response = await request(app).get('/api/trips/test-trip-id');

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
  });

  test('GET /api/trips/:tripId returns 404 for missing trip', async () => {
    // Mock trip service to return null (trip not found)
    jest.spyOn(TripsService.prototype, 'getTripById').mockResolvedValue(null);

    const response = await request(app).get('/api/trips/missing');

    expect(response.status).toBe(404);
    expect(response.body.success).toBe(false);
  });
});
