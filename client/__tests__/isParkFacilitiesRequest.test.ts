import { isParkFacilitiesRequest } from '../src/pwa/isParkFacilitiesRequest';

const requestFor = (path: string) => ({
  url: new URL(path, 'https://trailblzrs.test'),
});

const PATHS: [string, boolean][] = [
  ['/api/parks/yose/facilities', true],
  ['/api/parks', false],
  ['/api/parks/x/alerts', false],
  ['/api/parks/x/facilities/y', false],
  ['/api/parks/x/facilities/', false],
  ['/api/parks//facilities', false],
  ['/api/parks/x/y/facilities', false],
];

describe('isParkFacilitiesRequest', () => {
  it.each(PATHS)('matches %s: %s', (path, expected) => {
    expect(isParkFacilitiesRequest(requestFor(path))).toBe(expected);
  });

  // generateSW serialises the function with toString(); an import or module-level value would throw a ReferenceError here.
  const serialised: typeof isParkFacilitiesRequest = new Function(
    `return ${isParkFacilitiesRequest.toString()}`,
  )();

  it.each(PATHS)(
    'matches %s when rebuilt from source: %s',
    (path, expected) => {
      expect(serialised(requestFor(path))).toBe(expected);
    },
  );
});
