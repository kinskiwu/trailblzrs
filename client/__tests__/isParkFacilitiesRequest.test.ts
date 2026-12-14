import { isParkFacilitiesRequest } from '../src/pwa/isParkFacilitiesRequest';

const requestFor = (path: string) => ({
  url: new URL(path, 'https://trailblzrs.test'),
});

const CACHED_PATHS = ['/api/parks/yose/facilities'];

const UNCACHED_PATHS = [
  '/api/parks',
  '/api/parks/x/alerts',
  '/api/parks/x/facilities/y',
  '/api/parks/x/facilities/',
  '/api/parks//facilities',
  '/api/parks/x/y/facilities',
];

describe('isParkFacilitiesRequest', () => {
  it.each(CACHED_PATHS)('caches %s', (path) => {
    expect(isParkFacilitiesRequest(requestFor(path))).toBe(true);
  });

  it.each(UNCACHED_PATHS)('leaves %s out of the cache', (path) => {
    expect(isParkFacilitiesRequest(requestFor(path))).toBe(false);
  });

  describe('rebuilt from its source, as generateSW serialises it', () => {
    // An import or module-level value would throw a ReferenceError here.
    const serialised: typeof isParkFacilitiesRequest = new Function(
      `return ${isParkFacilitiesRequest.toString()}`,
    )();

    it.each(CACHED_PATHS)('caches %s', (path) => {
      expect(serialised(requestFor(path))).toBe(true);
    });

    it.each(UNCACHED_PATHS)('leaves %s out of the cache', (path) => {
      expect(serialised(requestFor(path))).toBe(false);
    });
  });
});
