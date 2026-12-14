import { CACHE_NAMES } from './cacheNames';

export const evictOfflineTrip = async (
  tripId: string,
  cacheStorage: Pick<CacheStorage, 'open'> | undefined = globalThis.caches,
): Promise<void> => {
  try {
    const cache = await cacheStorage?.open(CACHE_NAMES.trips);
    await cache?.delete(`/api/trips/${tripId}`);
  } catch {
    // A copy that stays behind ages out of the 50-entry cache.
  }
};
