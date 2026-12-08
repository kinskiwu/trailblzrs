import { jest } from '@jest/globals';
import type { Park } from '../src/models/parkSchema.js';
import { ParksCatalog } from '../src/services/parksCatalog.js';
import npsParks from './fixtures/npsParks.json' with { type: 'json' };
import { stubAxios } from './support/stubs.js';

const NPS_PARKS_URL = 'https://developer.nps.gov/api/v1/parks';

const catalogWith = (storedCount: number) => {
  const npsApi = stubAxios({ [NPS_PARKS_URL]: npsParks });
  const bulkWrite = jest.fn(async (_operations: unknown[]) => ({}));
  const estimatedDocumentCount = jest.fn(async () => storedCount);
  const catalog = new ParksCatalog(npsApi.client, 'test-key', {
    bulkWrite,
    estimatedDocumentCount,
  } as unknown as Pick<typeof Park, 'bulkWrite' | 'estimatedDocumentCount'>);
  return { catalog, npsApi, bulkWrite };
};

describe('ParksCatalog', () => {
  test('sync fetches every park from NPS once and upserts each in one bulkWrite', async () => {
    const { catalog, npsApi, bulkWrite } = catalogWith(0);

    const count = await catalog.sync();

    expect(count).toBe(npsParks.data.length);
    expect(npsApi.get).toHaveBeenCalledTimes(1);
    expect(npsApi.get).toHaveBeenCalledWith(
      NPS_PARKS_URL,
      expect.objectContaining({
        params: { limit: 1000 },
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
    const { catalog, bulkWrite } = catalogWith(0);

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

  test('syncIfEmpty does nothing when parks are stored', async () => {
    const { catalog, npsApi, bulkWrite } = catalogWith(470);

    await catalog.syncIfEmpty();

    expect(npsApi.get).not.toHaveBeenCalled();
    expect(bulkWrite).not.toHaveBeenCalled();
  });

  test('syncIfEmpty syncs when the collection is empty', async () => {
    const { catalog, bulkWrite } = catalogWith(0);

    await catalog.syncIfEmpty();

    expect(bulkWrite).toHaveBeenCalledTimes(1);
  });
});
