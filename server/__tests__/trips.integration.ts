import request from 'supertest';
import express from 'express';
import { jest } from '@jest/globals';
import type { Router } from 'express';

let tripsRouter: Router;
let Trip: typeof import('../src/models/tripSchema.js').Trip;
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
  const tripModule = await import('../src/models/tripSchema.js');

  tripsRouter = routerModule.default;
  Trip = tripModule.Trip;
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

  const stubTripQuery = (docs: unknown[]) => {
    const query = {
      sort: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      lean: jest.fn().mockResolvedValue(docs as never),
    };
    const find = jest.spyOn(Trip, 'find').mockReturnValue(query as never);
    return { find, query };
  };

  test('GET /api/trips lists summaries newest first with date range and park count', async () => {
    const { find, query } = stubTripQuery([
      {
        tripId: 'newer',
        updatedAt: new Date('2026-12-05T10:00:00.000Z'),
        tripDetails: [
          { date: '2026-12-09', parkDetails: [{ parkId: 'a' }] },
          {
            date: '2026-12-07',
            parkDetails: [{ parkId: 'b' }, { parkId: 'c' }],
          },
        ],
      },
      {
        tripId: 'older',
        updatedAt: new Date('2026-12-01T10:00:00.000Z'),
        tripDetails: [{ date: '2026-12-02', parkDetails: [{ parkId: 'd' }] }],
      },
    ]);

    const response = await request(app).get('/api/trips');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      success: true,
      data: {
        trips: [
          {
            tripId: 'newer',
            startDate: '2026-12-07',
            endDate: '2026-12-09',
            parkCount: 3,
            updatedAt: '2026-12-05T10:00:00.000Z',
          },
          {
            tripId: 'older',
            startDate: '2026-12-02',
            endDate: '2026-12-02',
            parkCount: 1,
            updatedAt: '2026-12-01T10:00:00.000Z',
          },
        ],
      },
    });
    expect(find).toHaveBeenCalledWith(
      {},
      'tripId tripDetails.date tripDetails.parkDetails.parkId updatedAt',
    );
    expect(query.sort).toHaveBeenCalledWith({ updatedAt: -1 });
    expect(query.limit).toHaveBeenCalledWith(20);
  });

  test('GET /api/trips caps limit at 100 and rejects non-numbers with 400', async () => {
    const { find, query } = stubTripQuery([]);

    const capped = await request(app).get('/api/trips?limit=500');
    expect(capped.status).toBe(200);
    expect(query.limit).toHaveBeenLastCalledWith(100);

    const accepted = await request(app).get('/api/trips?limit=5');
    expect(accepted.status).toBe(200);
    expect(query.limit).toHaveBeenLastCalledWith(5);

    find.mockClear();
    for (const limit of ['abc', '0', '-1', '1.5', '']) {
      const rejected = await request(app).get(`/api/trips?limit=${limit}`);
      expect(rejected.status).toBe(400);
      expect(rejected.body.success).toBe(false);
    }
    expect(find).not.toHaveBeenCalled();
  });

  test('GET /api/trips returns an empty list when there are no trips', async () => {
    stubTripQuery([]);

    const response = await request(app).get('/api/trips');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ success: true, data: { trips: [] } });
  });

  test('GET /api/trips/:tripId reads createdAt and updatedAt with the trip', async () => {
    const findOne = jest
      .spyOn(Trip, 'findOne')
      .mockResolvedValue(null as never);

    await request(app).get('/api/trips/trip-1');

    expect(findOne).toHaveBeenCalledWith(
      { tripId: 'trip-1' },
      'tripId tripDetails route vehicle createdAt updatedAt',
    );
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
