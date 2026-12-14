import { jest } from '@jest/globals';
import type { Park } from '../src/models/parkModel.js';
import { ParksCatalog } from '../src/services/parksCatalog.js';
import npsParks from './fixtures/npsParks.json' with { type: 'json' };
import { silentLogger } from './support/startParkDatabase.js';
import { stubAxios } from './support/stubs.js';

const NPS_PARKS_URL = 'https://developer.nps.gov/api/v1/parks';

const HOUR_MS = 60 * 60 * 1000;
const NOW_MS = Date.UTC(2026, 11, 7);

interface StoredCatalog {
  newestUpdateAgeMs: number | null;
  incompleteRows: number;
}

const FRESH_COMPLETE: StoredCatalog = {
  newestUpdateAgeMs: HOUR_MS,
  incompleteRows: 0,
};

const catalogWith = ({ newestUpdateAgeMs, incompleteRows }: StoredCatalog) => {
  const npsApi = stubAxios({ [NPS_PARKS_URL]: npsParks });
  const bulkWrite = jest.fn(async (_operations: unknown[]) => ({}));
  const findOne = jest.fn(async () =>
    newestUpdateAgeMs === null
      ? null
      : { updatedAt: new Date(NOW_MS - newestUpdateAgeMs) },
  );
  const countDocuments = jest.fn(async () => incompleteRows);
  const catalog = new ParksCatalog(
    npsApi.client,
    'test-key',
    { bulkWrite, findOne, countDocuments } as unknown as Pick<
      typeof Park,
      'bulkWrite' | 'findOne' | 'countDocuments'
    >,
    () => NOW_MS,
    silentLogger,
  );
  return { catalog, npsApi, bulkWrite };
};

describe('ParksCatalog', () => {
  test('sync fetches every park from NPS once and upserts each in one bulkWrite', async () => {
    const { catalog, npsApi, bulkWrite } = catalogWith(FRESH_COMPLETE);

    const parkIdByCode = await catalog.sync();

    expect(parkIdByCode.size).toBe(npsParks.data.length);
    expect(parkIdByCode.get('zion')).toBe('p-zion');
    expect(npsApi.get).toHaveBeenCalledTimes(1);
    expect(npsApi.get).toHaveBeenCalledWith(
      NPS_PARKS_URL,
      expect.objectContaining({
        params: { limit: 1000, start: 0 },
        headers: { 'X-Api-Key': 'test-key' },
        timeout: 8000,
      }),
    );
    expect(bulkWrite).toHaveBeenCalledTimes(1);
    const operations = bulkWrite.mock.calls[0][0] as {
      updateOne: { filter: unknown; upsert: boolean };
    }[];
    expect(operations).toHaveLength(npsParks.data.length);
    expect(operations[0].updateOne).toMatchObject({
      filter: { parkId: 'p-yose' },
      upsert: true,
    });
  });

  test('sync stores the NPS states list as an array', async () => {
    const { catalog, bulkWrite } = catalogWith(FRESH_COMPLETE);

    await catalog.sync();

    const operations = bulkWrite.mock.calls[0][0] as {
      updateOne: { filter: { parkId: string }; update: { $set: object } };
    }[];
    const yellowstone = operations.find(
      (op) => op.updateOne.filter.parkId === 'p-yell',
    );
    expect(yellowstone?.updateOne.update.$set).toMatchObject({
      name: 'Yellowstone National Park',
      states: ['WY', 'MT', 'ID'],
      geolocation: { latitude: 44.59824417, longitude: -110.5471695 },
    });
  });

  test.each<[string, StoredCatalog, boolean]>([
    [
      'the collection is empty',
      { newestUpdateAgeMs: null, incompleteRows: 0 },
      true,
    ],
    [
      'the last full sync was over 24 hours ago',
      { newestUpdateAgeMs: 25 * HOUR_MS, incompleteRows: 0 },
      true,
    ],
    [
      'a row lacks a filter field, states or coordinates',
      { newestUpdateAgeMs: HOUR_MS, incompleteRows: 1 },
      true,
    ],
    ['the catalog is fresh and complete', FRESH_COMPLETE, false],
  ])('isStale when %s is %s', async (_reason, stored, expected) => {
    const { catalog, npsApi } = catalogWith(stored);

    expect(await catalog.isStale()).toBe(expected);
    expect(npsApi.get).not.toHaveBeenCalled();
  });
});
