import request from 'supertest';
import type { Express } from 'express';
import { ParkFacilitiesController } from '../src/controllers/parkFacilitiesController.js';
import { createParkFacilitiesRouter } from '../src/routes/parkFacilitiesRouter.js';
import { ParkFacilitiesService } from '../src/services/parkFacilitiesService.js';
import placesFixture from './fixtures/npsParkPlaces.json' with { type: 'json' };
import centersFixture from './fixtures/npsVisitorCenters.json' with { type: 'json' };
import { buildTestApp } from './support/buildTestApp.js';
import { startParkDatabase } from './support/startParkDatabase.js';
import { stubAxios } from './support/stubs.js';

const PLACES_URL = 'https://developer.nps.gov/api/v1/amenities/parksplaces';
const CENTERS_URL = 'https://developer.nps.gov/api/v1/visitorcenters';
const apiKey = 'test-key';
const NOW = Date.UTC(2026, 11, 13);
const zion = {
  parkId: 'p1',
  parkCode: 'zion',
  geolocation: { latitude: 37.298, longitude: -113.026 },
};

describe('Park facilities API', () => {
  let database: Awaited<ReturnType<typeof startParkDatabase>>;
  let npsApi: ReturnType<typeof stubAxios>;
  let app: Express;

  beforeAll(async () => {
    database = await startParkDatabase();
    await database.facilitiesModel.init();
    await database.parkModel.create(zion);
  });

  afterAll(() => database.stop());

  beforeEach(async () => {
    await database.facilitiesModel.deleteMany({});
    npsApi = stubAxios({
      [PLACES_URL]: placesFixture,
      [CENTERS_URL]: centersFixture,
    });
    const service = new ParkFacilitiesService(
      npsApi.client,
      apiKey,
      database.facilitiesModel,
      database.parkModel,
      () => NOW,
    );
    app = buildTestApp({
      parkFacilities: createParkFacilitiesRouter(
        new ParkFacilitiesController(service),
      ),
    });
  });

  test('GET /api/parks/:parkId/facilities fetches a missing copy, stores it and returns it', async () => {
    const response = await request(app).get('/api/parks/p1/facilities');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      success: true,
      data: {
        restrooms: [
          {
            id: expect.any(String),
            name: 'Temple of Sinawava',
            url: 'https://www.nps.gov/places/temple-of-sinawava.htm',
          },
          expect.objectContaining({ name: 'The Zion Grotto' }),
          expect.objectContaining({ name: 'The Zion Lodge' }),
          { id: expect.any(String), name: 'Weeping Rock' },
          expect.objectContaining({ name: 'Zion Canyon Visitor Center' }),
          expect.objectContaining({ name: 'Zion Human History Museum' }),
        ],
        visitorCenters: [
          expect.objectContaining({ name: 'Zion Nature Center' }),
          expect.objectContaining({ name: 'Zion Canyon Visitor Center' }),
          expect.objectContaining({ name: 'Kolob Canyons Visitor Center' }),
          {
            id: expect.any(String),
            name: 'Human History Museum',
            url: expect.any(String),
            lat: null,
            lon: null,
          },
        ],
        checkedAt: new Date(NOW).toISOString(),
        stale: false,
        fuelInside: 'no',
        nearestTown: 'Springdale',
      },
    });
    expect(npsApi.get).toHaveBeenCalledWith(PLACES_URL, {
      params: { parkCode: 'zion', limit: 200 },
      headers: { 'X-Api-Key': apiKey },
      timeout: 8000,
    });
    expect(npsApi.get).toHaveBeenCalledWith(CENTERS_URL, {
      params: { parkCode: 'zion', limit: 50 },
      headers: { 'X-Api-Key': apiKey },
      timeout: 8000,
    });
    const stored = await database.facilitiesModel
      .findOne({ parkId: 'p1' })
      .lean();
    expect(stored?.checkedAt).toEqual(new Date(NOW));
    expect(stored?.restrooms).toHaveLength(6);

    const again = await request(app).get('/api/parks/p1/facilities');

    expect(again.body).toEqual(response.body);
    expect(npsApi.get).toHaveBeenCalledTimes(2);
  });
});
