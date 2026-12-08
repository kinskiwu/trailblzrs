import request from 'supertest';
import type { Express } from 'express';
import { TripsController } from '../src/controllers/tripsController.js';
import { createTripsRouter } from '../src/routes/tripsRouter.js';
import { TripsService } from '../src/services/tripsService.js';
import { buildTestApp } from './support/buildTestApp.js';
import {
  fakeForecastService,
  fakeParksService,
  fakeTripsService,
  stubTripModel,
} from './support/stubs.js';

let app: Express;
let parks: ReturnType<typeof fakeParksService>;
let forecast: ReturnType<typeof fakeForecastService>;
let trips: ReturnType<typeof fakeTripsService>;
let tripModel: ReturnType<typeof stubTripModel>;
let modelApp: Express;

beforeEach(() => {
  parks = fakeParksService();
  forecast = fakeForecastService();
  trips = fakeTripsService();
  tripModel = stubTripModel();
  modelApp = buildTestApp({
    trips: createTripsRouter(
      new TripsController(
        new TripsService(tripModel.model),
        parks,
        forecast,
        4,
      ),
    ),
  });
  app = buildTestApp({
    trips: createTripsRouter(new TripsController(trips, parks, forecast, 4)),
  });
});

describe('Trips API', () => {
  test('POST /api/trips creates a new trip', async () => {
    const parkSelections = Array(5)
      .fill(null)
      .map((_, i) => ({
        parkId: `park-${i}`,
        visitDate: '2025-04-15',
      }));

    // Mock parks service to return data for all requested parks
    parks.getParksByIds.mockResolvedValue(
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
    forecast.getForecastByParkId.mockResolvedValue({
      high: 75,
      low: 50,
      weather: 'Sunny',
      windSpeed: '5 mph',
      humidity: 40,
      precipitationChance: 10,
      icon: 'https://mock.com/icon.png',
    });

    // Mock trip creation to return a valid trip ID
    trips.createTrip.mockResolvedValue({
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
    parks.getParksByIds.mockResolvedValue([
      {
        parkId: 'park-1',
        name: 'Park',
        state: 'CA',
        npsLink: 'l',
        directions: 'd',
      },
    ] as never);
    forecast.getForecastByParkId.mockRejectedValue(new Error('NWS down'));
    const createTrip = trips.createTrip.mockResolvedValue({
      tripId: 'test-trip-id',
    });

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

  test('POST /api/trips returns 400 naming the parks that are missing from the DB', async () => {
    parks.getParksByIds.mockResolvedValue([]);

    const response = await request(app)
      .post('/api/trips')
      .send({
        parkSelections: [{ parkId: 'park-1', visitDate: '2025-04-15' }],
      });

    expect(response.status).toBe(400);
    expect(response.body.message).toContain('Unknown park');
    expect(response.body.details).toBe('park-1');
  });

  test('PUT /api/trips/:tripId updates an existing trip', async () => {
    parks.getParksByIds.mockResolvedValue([
      {
        parkId: 'park-1',
        name: 'Park',
        state: 'CA',
        npsLink: 'l',
        directions: 'd',
      },
    ] as never);
    forecast.getForecastByParkId.mockResolvedValue({
      high: 75,
      low: 50,
      weather: 'Sunny',
      windSpeed: '5 mph',
      humidity: 40,
      precipitationChance: 10,
      icon: 'https://mock.com/icon.png',
    });
    const updateTrip = trips.updateTrip.mockResolvedValue({ tripId: 'trip-1' });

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
    parks.getParksByIds.mockResolvedValue([{ parkId: 'park-1' }] as never);
    forecast.getForecastByParkId.mockRejectedValue(new Error('NWS down'));
    trips.updateTrip.mockResolvedValue(null);

    const response = await request(app)
      .put('/api/trips/missing')
      .send({
        parkSelections: [{ parkId: 'park-1', visitDate: '2025-04-15' }],
      });

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      success: false,
      message: 'Trip not found',
      details: null,
    });
  });

  test('PUT /api/trips/:tripId returns 400 for an empty park list', async () => {
    const updateTrip = trips.updateTrip;

    const response = await request(app)
      .put('/api/trips/trip-1')
      .send({ parkSelections: [] });

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
    expect(response.body.message).toBe('Add at least one park');
    expect(updateTrip).not.toHaveBeenCalled();
  });

  test('PUT /api/trips/:tripId accepts a past date and stores null forecast', async () => {
    parks.getParksByIds.mockResolvedValue([{ parkId: 'park-1' }] as never);
    forecast.getForecastByParkId.mockRejectedValue(
      new Error('date in the past'),
    );
    const updateTrip = trips.updateTrip.mockResolvedValue({ tripId: 'trip-1' });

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
    tripModel.query.lean.mockResolvedValue(docs);
    return { find: tripModel.find, query: tripModel.query };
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

    const response = await request(modelApp).get('/api/trips');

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

    const capped = await request(modelApp).get('/api/trips?limit=500');
    expect(capped.status).toBe(200);
    expect(query.limit).toHaveBeenLastCalledWith(100);

    const accepted = await request(modelApp).get('/api/trips?limit=5');
    expect(accepted.status).toBe(200);
    expect(query.limit).toHaveBeenLastCalledWith(5);

    find.mockClear();
    for (const limit of ['abc', '0', '-1', '1.5', '']) {
      const rejected = await request(modelApp).get(`/api/trips?limit=${limit}`);
      expect(rejected.status).toBe(400);
      expect(rejected.body.success).toBe(false);
    }
    expect(find).not.toHaveBeenCalled();
  });

  test('GET /api/trips returns an empty list when there are no trips', async () => {
    stubTripQuery([]);

    const response = await request(modelApp).get('/api/trips');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ success: true, data: { trips: [] } });
  });

  test('GET /api/trips/:tripId reads createdAt and updatedAt with the trip', async () => {
    await request(modelApp).get('/api/trips/trip-1');

    expect(tripModel.findOne).toHaveBeenCalledWith(
      { tripId: 'trip-1' },
      'tripId tripDetails route vehicle createdAt updatedAt',
    );
  });

  test('GET /api/trips/:tripId returns a trip', async () => {
    // Mock trip service to return a valid trip
    trips.getTripById.mockResolvedValue({
      tripId: 'test-trip-id',
      tripDetails: [],
    } as never);

    const response = await request(app).get('/api/trips/test-trip-id');

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
  });

  test('GET /api/trips/:tripId returns 404 for missing trip', async () => {
    // Mock trip service to return null (trip not found)
    trips.getTripById.mockResolvedValue(null);

    const response = await request(app).get('/api/trips/missing');

    expect(response.status).toBe(404);
    expect(response.body.success).toBe(false);
  });
});
