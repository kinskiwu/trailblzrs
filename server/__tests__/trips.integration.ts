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
    const response = await request(app)
      .post('/api/trips')
      .send({ parkSelections: [] });

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
    expect(response.body.message).toBe('Add at least one park');
  });

  test('POST /api/trips still saves when a park forecast fails', async () => {
    jest.spyOn(ParksService.prototype, 'getParksByIds').mockResolvedValue([
      {
        parkId: 'park-1',
        name: 'Park',
        state: 'CA',
        npsLink: 'l',
        directions: 'd',
      },
    ] as never);
    jest
      .spyOn(ForecastService.prototype, 'getForecastByParkId')
      .mockRejectedValue(new Error('NWS down'));
    const createTrip = jest
      .spyOn(TripsService.prototype, 'createTrip')
      .mockResolvedValue({ tripId: 'test-trip-id' });

    const response = await request(app)
      .post('/api/trips')
      .send({
        parkSelections: [{ parkId: 'park-1', visitDate: '2025-04-15' }],
      });

    expect(response.status).toBe(201);
    expect(createTrip.mock.calls[0]?.[0][0]?.forecastDetails[0]).toEqual({
      parkId: 'park-1',
      high: null,
      low: null,
      weather: null,
      windSpeed: null,
      humidity: null,
      precipitationChance: null,
      icon: null,
    });
  });

  test('POST /api/trips returns 500 when parks are missing from the DB', async () => {
    jest.spyOn(ParksService.prototype, 'getParksByIds').mockResolvedValue([]);

    const response = await request(app)
      .post('/api/trips')
      .send({
        parkSelections: [{ parkId: 'park-1', visitDate: '2025-04-15' }],
      });

    expect(response.status).toBe(500);
    expect(response.body.message).toBe('Failed to create trip');
    expect(response.body.details).toBe(
      'Missing parks in database. Ensure all parks are fetched via GET /api/parks first.',
    );
  });

  test('PUT /api/trips/:tripId updates an existing trip', async () => {
    jest.spyOn(ParksService.prototype, 'getParksByIds').mockResolvedValue([
      {
        parkId: 'park-1',
        name: 'Park',
        state: 'CA',
        npsLink: 'l',
        directions: 'd',
      },
    ] as never);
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
    const updateTrip = jest
      .spyOn(TripsService.prototype, 'updateTrip')
      .mockResolvedValue({ tripId: 'trip-1' });

    const response = await request(app)
      .put('/api/trips/trip-1')
      .send({
        parkSelections: [{ parkId: 'park-1', visitDate: '2025-04-15' }],
      });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      success: true,
      data: { tripId: 'trip-1' },
    });
    expect(updateTrip.mock.calls[0]?.[0]).toBe('trip-1');
  });

  test('PUT /api/trips/:tripId returns 404 for a missing trip', async () => {
    jest
      .spyOn(ParksService.prototype, 'getParksByIds')
      .mockResolvedValue([{ parkId: 'park-1' }] as never);
    jest
      .spyOn(ForecastService.prototype, 'getForecastByParkId')
      .mockRejectedValue(new Error('NWS down'));
    jest.spyOn(TripsService.prototype, 'updateTrip').mockResolvedValue(null);

    const response = await request(app)
      .put('/api/trips/missing')
      .send({
        parkSelections: [{ parkId: 'park-1', visitDate: '2025-04-15' }],
      });

    expect(response.status).toBe(404);
    expect(response.body.success).toBe(false);
  });

  test('PUT /api/trips/:tripId returns 400 for an empty park list', async () => {
    const updateTrip = jest.spyOn(TripsService.prototype, 'updateTrip');

    const response = await request(app)
      .put('/api/trips/trip-1')
      .send({ parkSelections: [] });

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
    expect(response.body.message).toBe('Add at least one park');
    expect(updateTrip).not.toHaveBeenCalled();
  });

  test('PUT /api/trips/:tripId accepts a past date and stores null forecast', async () => {
    jest
      .spyOn(ParksService.prototype, 'getParksByIds')
      .mockResolvedValue([{ parkId: 'park-1' }] as never);
    jest
      .spyOn(ForecastService.prototype, 'getForecastByParkId')
      .mockRejectedValue(new Error('date in the past'));
    const updateTrip = jest
      .spyOn(TripsService.prototype, 'updateTrip')
      .mockResolvedValue({ tripId: 'trip-1' });

    const response = await request(app)
      .put('/api/trips/trip-1')
      .send({
        parkSelections: [{ parkId: 'park-1', visitDate: '2020-01-01' }],
      });

    expect(response.status).toBe(200);
    expect(updateTrip.mock.calls[0]?.[1][0]?.forecastDetails[0]).toEqual({
      parkId: 'park-1',
      high: null,
      low: null,
      weather: null,
      windSpeed: null,
      humidity: null,
      precipitationChance: null,
      icon: null,
    });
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
