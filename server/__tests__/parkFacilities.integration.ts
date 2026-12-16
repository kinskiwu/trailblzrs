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
    await database.campgroundModel.deleteMany({});
    npsApi = stubAxios({
      [PLACES_URL]: placesFixture,
      [CENTERS_URL]: centersFixture,
    });
    const service = new ParkFacilitiesService(
      npsApi.client,
      apiKey,
      database.facilitiesModel,
      database.parkModel,
      database.campgroundModel,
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
        campgrounds: [],
        campgroundsSyncedAt: null,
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

  test("GET /api/parks/:parkId/facilities lists the park's stored campgrounds and when they synced", async () => {
    const syncedAt = new Date(NOW - 86_400_000);
    await database.parkModel.updateOne(
      { parkId: 'p1' },
      { $set: { 'enrichedAt.campgrounds': syncedAt } },
    );
    await database.campgroundModel.create([
      {
        npsId: 'c1',
        parkId: 'p1',
        name: 'Watchman Campground',
        sites: { total: 176 },
        amenities: {
          toilets: ['Flush Toilets - year round'],
          showers: ['None'],
          potableWater: ['Yes - year round'],
          cellPhoneReception: 'Yes - year round',
        },
        syncedAt,
      },
      {
        npsId: 'c4',
        parkId: 'p1',
        name: 'lava Point',
        sites: { total: 6 },
        syncedAt,
      },
      {
        npsId: 'c2',
        parkId: 'p1',
        name: 'South Campground',
        sites: { total: 127 },
        amenities: { toilets: ['Flush Toilets - seasonal'] },
        reservationUrl: 'https://www.recreation.gov/camping/campgrounds/272266',
        syncedAt,
      },
      { npsId: 'c5', parkId: 'p1', syncedAt },
      { npsId: 'c3', parkId: 'other', name: 'Elsewhere', syncedAt },
    ]);

    const response = await request(app).get('/api/parks/p1/facilities');

    expect(response.status).toBe(200);
    expect(response.body.data.campgroundsSyncedAt).toBe(syncedAt.toISOString());
    expect(response.body.data.campgrounds).toEqual([
      {
        id: 'c4',
        name: 'lava Point',
        sites: 6,
        toilets: [],
        showers: [],
        water: [],
        cell: null,
      },
      {
        id: 'c2',
        name: 'South Campground',
        sites: 127,
        toilets: ['Flush Toilets - seasonal'],
        showers: [],
        water: [],
        cell: null,
        reservationUrl: 'https://www.recreation.gov/camping/campgrounds/272266',
      },
      {
        id: 'c1',
        name: 'Watchman Campground',
        sites: 176,
        toilets: ['Flush Toilets - year round'],
        showers: ['None'],
        water: ['Yes - year round'],
        cell: 'Yes - year round',
      },
    ]);
    const stored = await database.facilitiesModel
      .findOne({ parkId: 'p1' })
      .lean();
    expect(stored).not.toHaveProperty('campgrounds');
  });
});
