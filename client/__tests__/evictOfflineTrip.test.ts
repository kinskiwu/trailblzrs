import { CACHE_NAMES } from '../src/lib/cacheNames';
import { evictOfflineTrip } from '../src/lib/evictOfflineTrip';

describe('evictOfflineTrip', () => {
  test('deletes the trip from the trips cache and nothing else', async () => {
    const cache = { delete: jest.fn().mockResolvedValue(true) };
    const cacheStorage = { open: jest.fn().mockResolvedValue(cache) };

    await evictOfflineTrip('trip-1', cacheStorage);

    expect(cacheStorage.open).toHaveBeenCalledWith(CACHE_NAMES.trips);
    expect(cache.delete).toHaveBeenCalledTimes(1);
    expect(cache.delete).toHaveBeenCalledWith('/api/trips/trip-1');
  });

  test.each([
    ['no Cache Storage', undefined],
    [
      'a throwing open',
      { open: jest.fn().mockRejectedValue(new Error('denied')) },
    ],
    [
      'a throwing delete',
      {
        open: jest
          .fn()
          .mockResolvedValue({ delete: jest.fn().mockRejectedValue(new Error()) }),
      },
    ],
  ])('fails quietly with %s', async (_label, cacheStorage) => {
    await expect(
      evictOfflineTrip('trip-1', cacheStorage),
    ).resolves.toBeUndefined();
  });
});
