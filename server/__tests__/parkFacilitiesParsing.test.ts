import {
  fuelInside,
  isTrustedBookingUrl,
  nearestFirst,
  toRestrooms,
  toVisitorCenter,
} from '../src/services/parkFacilitiesParsing.js';

const trustedUrlRows = (
  [
    ['https://www.nps.gov/places/zion-lodge.htm', true],
    ['https://www.recreation.gov/camping/campgrounds/232445', true],
    ['javascript:alert(1)', false],
    ['http://www.nps.gov/places/zion-lodge.htm', false],
    ['https://www.nps.gov.evil.example/places', false],
    ['https://evil.example/www.nps.gov', false],
    ['https://www.nps.gov@evil.example/', false],
    ['https://user:secret@www.nps.gov/places', false],
    ['https://nps.gov/places', false],
    ['https://www.nps.gov:8443/places', false],
    ['//www.nps.gov/places', false],
    ['/places/zion-lodge.htm', false],
    ['', false],
    [undefined, false],
    [42, false],
  ] as [unknown, boolean][]
).map(([url, trusted]): [string, () => unknown, unknown] => [
  `isTrustedBookingUrl(${JSON.stringify(url)})`,
  () => isTrustedBookingUrl(url),
  trusted,
]);

const centre = (name: string, lat: number | null, lon: number | null) => ({
  id: name,
  name,
  lat,
  lon,
});

describe('park facilities parsing', () => {
  test.each<[string, () => unknown, unknown]>([
    ...trustedUrlRows,
    [
      'a park without geolocation keeps centres with coordinates first',
      () =>
        nearestFirst(
          [centre('bare', null, null), centre('a', 1, 2), centre('b', 3, 4)],
          null,
        ).map(({ name }) => name),
      ['a', 'b', 'bare'],
    ],
    [
      'a coordinate that is not a string becomes null',
      () =>
        toVisitorCenter({
          id: 'Centre',
          name: 'Centre',
          latitude: undefined as unknown as string,
          longitude: '-112.9',
        }),
      centre('Centre', null, null),
    ],
    [
      'a park with fuel inside',
      () => fuelInside('yose'),
      { fuelInside: 'yes' },
    ],
    [
      'a park without fuel names its nearest town',
      () => fuelInside('zion'),
      { fuelInside: 'no', nearestTown: 'Springdale' },
    ],
    [
      'an unlisted park has unknown fuel',
      () => fuelInside('unlisted'),
      { fuelInside: 'unknown' },
    ],
    [
      'an inherited object key has unknown fuel',
      () => fuelInside('constructor'),
      { fuelInside: 'unknown' },
    ],
    [
      'a missing park code has unknown fuel',
      () => fuelInside(undefined),
      { fuelInside: 'unknown' },
    ],
    [
      'an amenity row without places adds no restrooms',
      () =>
        toRestrooms([
          { name: 'Restroom', parks: [{}] },
          { name: 'Restroom', parks: [{ places: [{ id: 'a', title: 'A' }] }] },
        ]),
      [{ id: 'a', name: 'A' }],
    ],
  ])('%s', (_label, actual, expected) => {
    expect(actual()).toEqual(expected);
  });
});
