import request from 'supertest';
import type { Express } from 'express';
import { ParkFacilitiesController } from '../src/controllers/parkFacilitiesController.js';
import { createParkFacilitiesRouter } from '../src/routes/parkFacilitiesRouter.js';
import { ParkFacilitiesService } from '../src/services/parkFacilitiesService.js';
import placesFixture from './fixtures/npsParkPlaces.json' with { type: 'json' };
import centersFixture from './fixtures/npsVisitorCenters.json' with { type: 'json' };
import { buildTestApp } from './support/buildTestApp.js';
import {
  stubAxios,
  stubParkFacilitiesModel,
  stubParkModel,
} from './support/stubs.js';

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
  let npsApi: ReturnType<typeof stubAxios>;
  let facilities: ReturnType<typeof stubParkFacilitiesModel>;
  let app: Express;

  beforeEach(() => {
    npsApi = stubAxios({
      [PLACES_URL]: placesFixture,
      [CENTERS_URL]: centersFixture,
    });
    facilities = stubParkFacilitiesModel();
    const service = new ParkFacilitiesService(
      npsApi.client,
      apiKey,
      facilities.model,
      stubParkModel([], zion).model,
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
    expect(facilities.updateOne).toHaveBeenCalledWith(
      { parkId: 'p1' },
      {
        $set: {
          checkedAt: new Date(NOW),
          restrooms: response.body.data.restrooms,
          visitorCenters: response.body.data.visitorCenters,
        },
      },
      { upsert: true },
    );
  });
});
