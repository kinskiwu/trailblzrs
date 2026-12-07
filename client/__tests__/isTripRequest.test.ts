import { isTripRequest } from '../src/pwa/isTripRequest';

const requestFor = (path: string) => ({
  url: new URL(path, 'https://trailblzrs.test'),
});

describe('isTripRequest', () => {
  it.each(['/api/trips', '/api/trips/65f1c2d3e4a5b6c7d8e9f0a1'])(
    'caches %s',
    (path) => {
      expect(isTripRequest(requestFor(path))).toBe(true);
    },
  );

  it.each([
    '/api/trips/65f1c2d3e4a5b6c7d8e9f0a1/route',
    '/api/geocode',
    '/api/geocode/place',
    '/api/geocode/reverse',
    '/api/plan',
  ])('leaves %s out of the cache', (path) => {
    expect(isTripRequest(requestFor(path))).toBe(false);
  });
});
