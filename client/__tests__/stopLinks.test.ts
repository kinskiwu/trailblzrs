import {
  legLinks,
  type GooglePoint,
  type LegPoint,
  type NpsPoint,
} from '../src/lib/stopLinks';

const nps = (lat: number, lon: number): NpsPoint => ({
  origin: 'nps',
  lat,
  lon,
});
const google = (lat: number, lon: number): GooglePoint => ({
  origin: 'google',
  lat,
  lon,
});

const APPLE = 'https://maps.apple.com/directions';
const GOOGLE = 'https://www.google.com/maps/dir/?api=1';

describe('legLinks', () => {
  test.each([
    {
      name: 'a park-to-park leg offers Google and Apple links',
      from: nps(36.1, -112.1),
      via: [],
      to: nps(37.3, -113),
      google: `${GOOGLE}&origin=36.1,-112.1&destination=37.3,-113&travelmode=driving`,
      apple: `${APPLE}?source=36.1,-112.1&destination=37.3,-113&mode=driving`,
    },
    {
      name: 'negative and decimal coordinates stay bare lat,lon',
      from: nps(-33.8688, 151.2093),
      via: [],
      to: nps(36.05, -112.14),
      google: `${GOOGLE}&origin=-33.8688,151.2093&destination=36.05,-112.14&travelmode=driving`,
      apple: `${APPLE}?source=-33.8688,151.2093&destination=36.05,-112.14&mode=driving`,
    },
    {
      name: 'Google joins waypoints with %7C and Apple repeats waypoint=',
      from: nps(1, 2),
      via: [nps(3, 4), nps(5, 6)],
      to: nps(7, 8),
      google: `${GOOGLE}&origin=1,2&destination=7,8&waypoints=3,4%7C5,6&travelmode=driving`,
      apple: `${APPLE}?source=1,2&destination=7,8&waypoint=3,4&waypoint=5,6&mode=driving`,
    },
  ])('$name', ({ from, via, to, google, apple }) => {
    expect(legLinks(from, via, to)).toEqual({ google, apple });
  });

  const START = google(40.7, -74);
  const ROUND_END = google(40.7, -74);
  const ONE_WAY_END = google(34.05, -118.24);
  const [A, B, C] = [nps(36.1, -112.1), nps(37.3, -113), nps(38.6, -109.6)];

  test.each<[string, LegPoint, LegPoint[], LegPoint, boolean]>([
    ['round trip, first leg', START, [], A, false],
    ['round trip, middle leg', A, [], B, true],
    ['round trip, middle leg via a park', A, [B], C, true],
    ['round trip, last leg', C, [], ROUND_END, false],
    ['one-way trip, first leg', START, [], A, false],
    ['one-way trip, middle leg', A, [], B, true],
    ['one-way trip, last leg', C, [], ONE_WAY_END, false],
    ['a Google point between two parks', A, [google(3, 4)], B, false],
  ])('%s', (_name, from, via, to, hasApple) => {
    const { apple } = legLinks(from, via, to);

    expect(apple !== undefined).toBe(hasApple);
    for (const point of [from, ...via, to].filter(
      (p) => p.origin === 'google',
    )) {
      expect(apple ?? '').not.toContain(`${point.lat},${point.lon}`);
    }
  });
});
