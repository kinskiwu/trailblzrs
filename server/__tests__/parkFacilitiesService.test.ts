import { jest } from '@jest/globals';
import { NotFoundError, UpstreamUnavailableError } from '../src/errors.js';
import { ParkFacilitiesService } from '../src/services/parkFacilitiesService.js';
import placesFixture from './fixtures/npsParkPlaces.json' with { type: 'json' };
import centersFixture from './fixtures/npsVisitorCenters.json' with { type: 'json' };
import {
  failingAxios,
  stubAxios,
  stubCampgroundModel,
  stubParkFacilitiesModel,
  stubParkModel,
} from './support/stubs.js';

const PLACES_URL = 'https://developer.nps.gov/api/v1/amenities/parksplaces';
const CENTERS_URL = 'https://developer.nps.gov/api/v1/visitorcenters';
const DAY_MS = 86_400_000;
const NOW = Date.UTC(2026, 11, 13);
const apiKey = 'test-key';
const zion = { parkId: 'p1', parkCode: 'zion' };

const storedAt = (ageMs: number) => ({
  parkId: 'p1',
  parkCode: 'zion',
  checkedAt: new Date(NOW - ageMs),
  restrooms: [{ id: 'r1', name: 'Stored restroom' }],
  visitorCenters: [],
});
const failure = (status: number) =>
  Object.assign(new Error(`Request failed with status code ${status}`), {
    response: { status },
  });

type Stored = 'fresh' | 'stale' | 'none';
type Nps = 'up' | 'down' | '429';
type Expected =
  { npsCalls: number; stale: boolean } | 'unavailable' | 'notFound';

describe('ParkFacilitiesService.getFacilities', () => {
  afterEach(() => jest.restoreAllMocks());

  test.each<
    [
      Stored,
      Nps,
      { parkKnown?: false; writeFails?: true; noStoredCode?: true },
      Expected,
    ]
  >([
    ['fresh', 'up', {}, { npsCalls: 0, stale: false }],
    ['fresh', 'down', {}, { npsCalls: 0, stale: false }],
    ['stale', 'up', {}, { npsCalls: 2, stale: false }],
    ['none', 'up', {}, { npsCalls: 2, stale: false }],
    ['none', 'up', { writeFails: true }, { npsCalls: 2, stale: false }],
    ['stale', 'down', {}, { npsCalls: 2, stale: true }],
    ['stale', '429', {}, { npsCalls: 2, stale: true }],
    ['stale', 'down', { noStoredCode: true }, { npsCalls: 2, stale: true }],
    ['none', 'down', {}, 'unavailable'],
    ['none', '429', {}, 'unavailable'],
    ['none', 'up', { parkKnown: false }, 'notFound'],
  ])('%s copy with NPS %s %o', async (stored, nps, options, expected) => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const copy = {
      fresh: storedAt(DAY_MS),
      stale: storedAt(7 * DAY_MS),
      none: null,
    }[stored];
    if (copy && options.noStoredCode)
      delete (copy as { parkCode?: string }).parkCode;
    const model = stubParkFacilitiesModel(copy);
    if (options.writeFails) {
      model.updateOne.mockRejectedValue(new Error('write failed'));
    }
    const api =
      nps === 'up'
        ? stubAxios({
            [PLACES_URL]: placesFixture,
            [CENTERS_URL]: centersFixture,
          })
        : failingAxios(failure(nps === '429' ? 429 : 503));
    const service = new ParkFacilitiesService(
      api.client,
      apiKey,
      model.model,
      stubParkModel([], options.parkKnown === false ? null : zion).model,
      stubCampgroundModel().model,
      () => NOW,
    );

    const result = service.getFacilities('p1');

    if (expected === 'notFound') {
      await expect(result).rejects.toThrow(NotFoundError);
      expect(api.get).not.toHaveBeenCalled();
    } else if (expected === 'unavailable') {
      await expect(result).rejects.toThrow(UpstreamUnavailableError);
      await expect(result).rejects.toThrow('Park facilities are unavailable');
      expect(warn).not.toHaveBeenCalled();
    } else {
      expect(await result).toMatchObject({
        stale: expected.stale,
        fuelInside: 'no',
        nearestTown: 'Springdale',
      });
      if (options.writeFails) {
        expect(warn).toHaveBeenCalledWith(
          expect.stringContaining('Storing facilities failed'),
        );
      }
      expect(api.get).toHaveBeenCalledTimes(expected.npsCalls);
      expect(model.updateOne).toHaveBeenCalledTimes(
        nps === 'up' && expected.npsCalls > 0 ? 1 : 0,
      );
    }
    expect(JSON.stringify(warn.mock.calls)).not.toContain(apiKey);
  });
});

describe('ParkFacilitiesService campgrounds', () => {
  const SYNCED_AT = new Date(NOW - 2 * DAY_MS);
  const campground = (overrides: object = {}) => ({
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
    reservationUrl: 'https://www.recreation.gov/camping/campgrounds/232445',
    ...overrides,
  });
  const watchman = {
    id: 'c1',
    name: 'Watchman Campground',
    sites: 176,
    toilets: ['Flush Toilets - year round'],
    showers: ['None'],
    water: ['Yes - year round'],
    cell: 'Yes - year round',
    reservationUrl: 'https://www.recreation.gov/camping/campgrounds/232445',
  };

  test.each<[string, Date | undefined, object[], object[], Date | null]>([
    [
      'synced with campgrounds',
      SYNCED_AT,
      [campground()],
      [watchman],
      SYNCED_AT,
    ],
    ['synced with none', SYNCED_AT, [], [], SYNCED_AT],
    ['never synced', undefined, [], [], null],
    [
      'a campground without a name is skipped',
      SYNCED_AT,
      [campground({ name: undefined }), campground({ name: '' }), campground()],
      [watchman],
      SYNCED_AT,
    ],
    [
      'an untrusted reservation URL is dropped',
      SYNCED_AT,
      [campground({ reservationUrl: 'https://evil.example/book' })],
      [{ ...watchman, reservationUrl: undefined }],
      SYNCED_AT,
    ],
  ])('%s', async (_name, syncedAt, rows, expected, expectedSyncedAt) => {
    const facilities = stubParkFacilitiesModel(storedAt(DAY_MS));
    const campgrounds = stubCampgroundModel(rows);
    const parks = stubParkModel([], {
      ...zion,
      enrichedAt: { campgrounds: syncedAt },
    });
    const service = new ParkFacilitiesService(
      stubAxios().client,
      apiKey,
      facilities.model,
      parks.model,
      campgrounds.model,
      () => NOW,
    );

    const result = await service.getFacilities('p1');

    expect(result.campgrounds).toEqual(expected);
    expect(result.campgroundsSyncedAt).toEqual(expectedSyncedAt);
    expect(campgrounds.find).toHaveBeenCalledWith({ parkId: 'p1' }, null, {
      lean: true,
      sort: { name: 1 },
      collation: { locale: 'en' },
    });
    expect(parks.findOne).toHaveBeenCalledWith(
      { parkId: 'p1' },
      'parkCode npsLink geolocation enrichedAt',
      { lean: true },
    );
    expect(facilities.updateOne).not.toHaveBeenCalled();
  });
});
