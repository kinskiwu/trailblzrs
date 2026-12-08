import {
  buildGoogleMapsUrls,
  routeGoogleMapsUrls,
  toExportStops,
  toGpx,
  toIcs,
} from '../src/lib/exportTrip';
import type { LatLon, TripDay, TripRoute } from '../src/types';

const stop = (parkId: string, name: string, lat: number, lon: number) => ({
  parkId,
  name,
  lat,
  lon,
});

const tripDay = (date: string, parkNames: string[]): TripDay => ({
  date,
  parkDetails: parkNames.map((parkName, i) => ({
    parkId: `p${i}`,
    parkName,
    state: 'CA',
    npsLink: '',
    directions: '',
  })),
  forecastDetails: [],
});

const parseGpx = (gpx: string) =>
  new DOMParser().parseFromString(gpx, 'application/xml');

describe('toGpx', () => {
  test('writes one waypoint per stop in the given order and no track', () => {
    const stops = [
      stop('yose', 'Yosemite', 37.8, -119.5),
      stop('seki', 'Sequoia', 36.5, -118.5),
    ];

    const gpx = toGpx(stops);
    const doc = parseGpx(gpx);

    const waypointNames = [...doc.querySelectorAll('wpt > name')].map(
      (n) => n.textContent,
    );
    expect(waypointNames).toEqual(['Yosemite', 'Sequoia']);
    const waypointCoordinates = [...doc.querySelectorAll('wpt')].map((w) => [
      w.getAttribute('lat'),
      w.getAttribute('lon'),
    ]);
    expect(waypointCoordinates).toEqual([
      ['37.8', '-119.5'],
      ['36.5', '-118.5'],
    ]);
    expect(gpx).not.toContain('<trk');
    const root = doc.documentElement;
    expect(root.getAttribute('version')).toBe('1.1');
    expect(root.getAttribute('creator')).toBe('Trailblzrs');
    expect(root.getAttribute('xmlns')).toBe(
      'http://www.topografix.com/GPX/1/1',
    );
  });

  test('XML-escapes a park name', () => {
    const name = `Sequoia & Kings Canyon <"Giant" 'Forest'>`;

    const gpx = toGpx([stop('seki', name, 36.5, -118.5)]);

    expect(gpx).toContain(
      '<name>Sequoia &amp; Kings Canyon &lt;&quot;Giant&quot; &apos;Forest&apos;&gt;</name>',
    );
    expect(parseGpx(gpx).querySelector('wpt > name')?.textContent).toBe(name);
  });
});

describe('toIcs', () => {
  test('emits one all-day event per day with next-day DTEND and CRLF', () => {
    const trip = [
      tripDay('2026-12-06', ['Yosemite', 'Sequoia']),
      tripDay('2026-12-07', ['Death Valley']),
    ];

    const ics = toIcs(trip, 'trip-1');

    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2);
    expect(ics).toContain('PRODID:-//Trailblzrs//EN');
    expect(ics).toContain('DTSTART;VALUE=DATE:20261206\r\n');
    expect(ics).toContain('DTEND;VALUE=DATE:20261207\r\n');
    expect(ics).toContain('SUMMARY:Yosemite\\, Sequoia\r\n');
    expect(ics).toContain('UID:trip-1-20261206@trailblzrs\r\n');
    expect(ics).toContain('UID:trip-1-20261207@trailblzrs\r\n');
    expect(ics.replace(/\r\n/g, '')).not.toMatch(/[\r\n]/);
  });

  test('DTEND rolls over month end', () => {
    const ics = toIcs([tripDay('2026-12-31', ['Yosemite'])], 'trip-1');

    expect(ics).toContain('DTSTART;VALUE=DATE:20261231\r\n');
    expect(ics).toContain('DTEND;VALUE=DATE:20270101\r\n');
  });
});

describe('toExportStops', () => {
  const park = (parkId: string, name: string, geolocation?: object) => ({
    parkId,
    name,
    activities: [],
    historicalRelevance: [],
    geolocation,
  });

  test('keeps the given park order and maps latitude and longitude to lat and lon', () => {
    const parks = [
      park('b', 'Bryce', { latitude: 37.59, longitude: -112.18 }),
      park('a', 'Arches', { latitude: 38.73, longitude: -109.59 }),
    ];

    expect(toExportStops(['a', 'b'], parks)).toEqual([
      stop('a', 'Arches', 38.73, -109.59),
      stop('b', 'Bryce', 37.59, -112.18),
    ]);
  });

  test('skips parks that are missing or have no coordinates', () => {
    const parks = [
      park('a', 'Arches'),
      park('b', 'Bryce', { latitude: 37.59 }),
    ];

    expect(toExportStops(['a', 'b', 'gone'], parks)).toEqual([]);
  });
});

const START: LatLon = { lat: 40, lon: -111 };
const END: LatLon = { lat: 41, lon: -112 };
const PARKS = Object.fromEntries(
  [...'ABCDEFGH'].map((name, i): [string, LatLon] => [
    name,
    { lat: i + 1, lon: -(i + 1) },
  ]),
);
const at = (names: string) => [...names].map((name) => PARKS[name]);
const point = ({ lat, lon }: LatLon) => `${lat},${lon}`;

const legs = (urls: string[]) =>
  urls.map((url) => {
    const params = new URL(url).searchParams;
    return {
      origin: params.get('origin'),
      waypoints: params.get('waypoints')?.split('|') ?? [],
      destination: params.get('destination'),
    };
  });

const leg = (origin: LatLon, via: string, destination: LatLon) => ({
  origin: point(origin),
  waypoints: at(via).map(point),
  destination: point(destination),
});

describe('buildGoogleMapsUrls', () => {
  test('a round trip of two parks in one day makes one link with the exact format', () => {
    const urls = buildGoogleMapsUrls({
      start: { lat: 40, lon: -111 },
      end: { lat: 40, lon: -111 },
      days: [
        [
          { lat: 37.2, lon: -112.9 },
          { lat: 37.6, lon: -112.2 },
        ],
      ],
    });

    expect(urls).toEqual([
      'https://www.google.com/maps/dir/?api=1&origin=40,-111&destination=40,-111&waypoints=37.2,-112.9%7C37.6,-112.2&travelmode=driving',
    ]);
  });

  test('a trip of 3 parks over several days still makes one link', () => {
    const urls = buildGoogleMapsUrls({
      start: START,
      end: END,
      days: [at('A'), at('BC')],
    });

    expect(legs(urls)).toEqual([leg(START, 'ABC', END)]);
  });

  test('each day makes its own link, and the last day ends at the end point', () => {
    const urls = buildGoogleMapsUrls({
      start: START,
      end: END,
      days: [at('ABC'), at('DEF')],
    });

    expect(legs(urls)).toEqual([
      leg(START, 'AB', PARKS.C),
      leg(PARKS.C, 'DEF', END),
    ]);
  });

  test('6 parks in one day split at the first half and end at the start', () => {
    const urls = buildGoogleMapsUrls({
      start: START,
      end: START,
      days: [at('ABCDEF')],
    });

    expect(legs(urls)).toEqual([
      leg(START, 'AB', PARKS.C),
      leg(PARKS.C, 'DEF', START),
    ]);
  });

  test('4 parks in one day split two and two', () => {
    const urls = buildGoogleMapsUrls({
      start: START,
      end: START,
      days: [at('ABCD')],
    });

    expect(legs(urls)).toEqual([
      leg(START, 'A', PARKS.B),
      leg(PARKS.B, 'CD', START),
    ]);
  });

  test('an empty last day links the previous last park to the end point', () => {
    const urls = buildGoogleMapsUrls({
      start: START,
      end: END,
      days: [at('ABCD'), []],
    });

    expect(legs(urls)).toEqual([
      leg(START, 'A', PARKS.B),
      leg(PARKS.B, 'C', PARKS.D),
      leg(PARKS.D, '', END),
    ]);
    expect(urls[2]).not.toContain('waypoints');
  });

  test('an empty day in the middle makes no link', () => {
    const urls = buildGoogleMapsUrls({
      start: START,
      end: END,
      days: [at('AB'), [], at('CD')],
    });

    expect(legs(urls)).toEqual([
      leg(START, 'A', PARKS.B),
      leg(PARKS.B, 'CD', END),
    ]);
  });

  test('8 parks in one day split again so no link has more than 3 waypoints', () => {
    const urls = buildGoogleMapsUrls({
      start: START,
      end: START,
      days: [at('ABCDEFGH')],
    });

    expect(legs(urls)).toEqual([
      leg(START, 'ABC', PARKS.D),
      leg(PARKS.D, 'E', PARKS.F),
      leg(PARKS.F, 'GH', START),
    ]);
  });

  test('25 parks over 8 days stay within 2,048 characters and 3 waypoints per link', () => {
    const parks = Array.from({ length: 25 }, (_, i) => ({
      lat: 36.123456 + i,
      lon: -112.123456 - i,
    }));
    const dayLengths = [4, 3, 3, 3, 3, 3, 3, 3];
    const days = dayLengths.map((length, day) => {
      const first = dayLengths.slice(0, day).reduce((a, b) => a + b, 0);
      return parks.slice(first, first + length);
    });

    const urls = buildGoogleMapsUrls({ start: START, end: END, days });

    expect(days.flat()).toHaveLength(25);
    expect(urls.length).toBeGreaterThan(1);
    urls.forEach((url) => {
      expect(url.length).toBeLessThanOrEqual(2048);
    });
    legs(urls).forEach(({ waypoints }) => {
      expect(waypoints.length).toBeLessThanOrEqual(3);
    });
  });
});

describe('routeGoogleMapsUrls', () => {
  const stopsByName = Object.entries(PARKS).map(([name, { lat, lon }]) =>
    stop(name, name, lat, lon),
  );
  const place = (latLon: LatLon) => ({
    placeId: 'p',
    label: 'Place',
    ...latLon,
  });
  const route = (
    days: string[][],
  ): Pick<TripRoute, 'start' | 'end' | 'days'> => ({
    start: place(START),
    end: place(END),
    days: days.map((parkIds, i) => ({
      date: `2026-12-1${i}`,
      parkIds,
      driveMinutes: 60,
      distanceMiles: 50,
      longDrive: false,
    })),
  });

  test('maps each day to its stops and uses the route start and end', () => {
    const urls = routeGoogleMapsUrls(route([['A', 'B'], ['C']]), stopsByName);

    expect(legs(urls)).toEqual([leg(START, 'ABC', END)]);
  });

  test('makes no link while a park of the route has no stop yet', () => {
    expect(
      routeGoogleMapsUrls(route([['A', 'B']]), stopsByName.slice(0, 1)),
    ).toEqual([]);
    expect(routeGoogleMapsUrls(route([['A', 'B']]), [])).toEqual([]);
  });
});
