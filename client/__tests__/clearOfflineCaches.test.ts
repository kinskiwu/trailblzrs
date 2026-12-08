import { CACHE_NAMES } from '../src/lib/cacheNames';
import { clearOfflineCaches } from '../src/lib/clearOfflineCaches';

describe('clearOfflineCaches', () => {
  test('deletes the trips and nps-images caches and nothing else', async () => {
    const cacheStorage = { delete: jest.fn().mockResolvedValue(true) };

    await clearOfflineCaches(cacheStorage);

    expect(CACHE_NAMES).toEqual({ trips: 'trips', npsImages: 'nps-images' });
    expect(cacheStorage.delete.mock.calls.map(([name]) => name).sort()).toEqual(
      ['nps-images', 'trips'],
    );
  });

  test('does nothing when the browser has no Cache Storage', async () => {
    Object.defineProperty(globalThis, 'caches', {
      value: undefined,
      configurable: true,
    });

    await expect(clearOfflineCaches()).resolves.toBeUndefined();
  });
});
