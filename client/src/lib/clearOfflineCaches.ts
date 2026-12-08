import { CACHE_NAMES } from './cacheNames';

export const clearOfflineCaches = async (
  cacheStorage: Pick<CacheStorage, 'delete'> | undefined = globalThis.caches,
): Promise<void> => {
  if (!cacheStorage) return;
  await Promise.all(
    Object.values(CACHE_NAMES).map((name) => cacheStorage.delete(name)),
  );
};
