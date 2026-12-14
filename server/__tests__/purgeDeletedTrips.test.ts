import { jest } from '@jest/globals';
import type { Trip } from '../src/models/tripModel.js';
import { purgeDeletedTrips } from '../src/commands/purgeDeletedTrips.js';
import { TRIP_RETENTION_MS } from '../src/services/tripLifecycle.js';

const NOW = Date.parse('2026-12-13T00:00:00Z');

describe('purgeDeletedTrips', () => {
  test('deletes trips deleted before the retention cutoff and returns how many', async () => {
    const deleteMany = jest
      .fn<() => Promise<unknown>>()
      .mockResolvedValue({ deletedCount: 3 });
    const tripModel = { deleteMany } as unknown as Pick<
      typeof Trip,
      'deleteMany'
    >;

    const purged = await purgeDeletedTrips({ tripModel }, NOW);

    expect(purged).toBe(3);
    expect(deleteMany).toHaveBeenCalledWith({
      deletedAt: { $lt: new Date(NOW - TRIP_RETENTION_MS) },
    });
  });
});
