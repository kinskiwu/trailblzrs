import { isTripRequest } from '../src/pwa/isTripRequest';

const requestFor = (path: string) => ({
  url: new URL(path, 'https://trailblzrs.test'),
});

const TRIP_ID = '65f1c2d3e4a5b6c7d8e9f0a1';

const CACHED_PATHS = ['/api/trips', `/api/trips/${TRIP_ID}`];

const UNCACHED_PATHS = [
  `/api/trips/${TRIP_ID}/route`,
  `/api/trips/${TRIP_ID}/route/`,
  `/api/trips/${TRIP_ID}/Route`,
  `/api/trips/${TRIP_ID}/other`,
  '/api/geocode',
  '/api/geocode/place',
  '/api/geocode/reverse',
  '/api/plan',
];

describe('isTripRequest', () => {
  it.each(CACHED_PATHS)('caches %s', (path) => {
    expect(isTripRequest(requestFor(path))).toBe(true);
  });

  it.each(UNCACHED_PATHS)('leaves %s out of the cache', (path) => {
    expect(isTripRequest(requestFor(path))).toBe(false);
  });

  describe('rebuilt from its source, as generateSW serialises it', () => {
    // An import or module-level value would throw a ReferenceError here.
    const serialised: typeof isTripRequest = new Function(
      `return ${isTripRequest.toString()}`,
    )();

    it.each(CACHED_PATHS)('caches %s', (path) => {
      expect(serialised(requestFor(path))).toBe(true);
    });

    it.each(UNCACHED_PATHS)('leaves %s out of the cache', (path) => {
      expect(serialised(requestFor(path))).toBe(false);
    });
  });
});
