import {
  buildGoogleMapsUrls,
  exportFileName,
  routeGoogleMapsUrls,
  toExportStops,
  toGpx,
} from '../src/lib/exportTrip';
import { toIcs } from '../src/lib/exportIcs';
import type { LatLon, DatedTripDay, TripRoute } from '../src/types';

const stop = (parkId: string, name: string, lat: number, lon: number) => ({
  parkId,
  name,
  lat,
  lon,
});

const tripDay = (date: string, parkNames: string[]): DatedTripDay => ({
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

const saltLake = {
  placeId: 'slc',
  label: 'Salt Lake City, UT',
  lat: 40.76,
  lon: -111.89,
};
const lasVegas = {
  placeId: 'las',
  label: 'Las Vegas, NV',
  lat: 36.17,
  lon: -115.14,
};

const plannedDay = (date: string, parkIds: string[]) => ({
  date,
  parkIds,
  driveMinutes: 60,
  distanceMiles: 50,
  longDrive: false,
});

const utahRoute = (overrides: Partial<TripRoute>): TripRoute => ({
  start: saltLake,
  end: saltLake,
  roundTrip: true,
  maxDriveHours: 6,
  days: [
    plannedDay('2026-12-15', ['arch']),
    plannedDay('2026-12-16', ['zion']),
  ],
  finalLeg: { driveMinutes: 240, distanceMiles: 300 },
  geometry: [],
  ...overrides,
});

const roundTrip = utahRoute({
  days: [
    plannedDay('2026-12-15', ['arch']),
    plannedDay('2026-12-16', ['zion']),
    plannedDay('2026-12-17', []),
  ],
});
const oneWay = utahRoute({
  end: lasVegas,
  roundTrip: false,
  days: [
    plannedDay('2026-12-15', ['arch']),
    plannedDay('2026-12-16', ['zion']),
    plannedDay('2026-12-17', []),
  ],
});
const roundTripHomeSameDay = utahRoute({});

const utahStops = [
  stop('arch', 'Arches', 38.73, -109.59),
  stop('zion', 'Zion', 37.3, -113.03),
];
const utahDays = [
  tripDay('2026-12-15', ['Arches']),
  tripDay('2026-12-16', ['Zion']),
];

const GPX_HEAD = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<gpx version="1.1" creator="Trailblzrs" xmlns="http://www.topografix.com/GPX/1/1">',
  '<metadata><name>Utah loop</name></metadata>',
];
const START_WAYPOINT =
  '<wpt lat="40.76" lon="-111.89"><name>Start: Salt Lake City, UT</name></wpt>';
const PARK_WAYPOINTS = [
  '<wpt lat="38.73" lon="-109.59"><name>Arches</name></wpt>',
  '<wpt lat="37.3" lon="-113.03"><name>Zion</name></wpt>',
];

const parseGpx = (gpx: string) =>
  new DOMParser().parseFromString(gpx, 'application/xml');

describe('toGpx', () => {
  test.each([
    {
      trip: 'a round trip',
      route: roundTrip,
      waypoints: [START_WAYPOINT, ...PARK_WAYPOINTS],
    },
    {
      trip: 'a one-way trip',
      route: oneWay,
      waypoints: [
        START_WAYPOINT,
        ...PARK_WAYPOINTS,
        '<wpt lat="36.17" lon="-115.14"><name>End: Las Vegas, NV</name></wpt>',
      ],
    },
    {
      trip: 'a trip whose route has not loaded',
      route: undefined,
      waypoints: PARK_WAYPOINTS,
    },
  ])(
    'names the trip and lists the waypoints of $trip in visit order',
    ({ route, waypoints }) => {
      const gpx = toGpx({ title: 'Utah loop', stops: utahStops, route });

      expect(gpx).toBe([...GPX_HEAD, ...waypoints, '</gpx>', ''].join('\n'));
      expect(gpx).not.toContain('<trk');
      expect(parseGpx(gpx).querySelector('parsererror')).toBeNull();
    },
  );

  test('XML-escapes the trip title and a park name', () => {
    const name = `Sequoia & Kings Canyon <"Giant" 'Forest'>`;

    const gpx = toGpx({
      title: 'Parks & rec',
      stops: [stop('seki', name, 36.5, -118.5)],
    });

    expect(gpx).toContain('<metadata><name>Parks &amp; rec</name></metadata>');
    expect(gpx).toContain(
      '<name>Sequoia &amp; Kings Canyon &lt;&quot;Giant&quot; &apos;Forest&apos;&gt;</name>',
    );
    expect(parseGpx(gpx).querySelector('wpt > name')?.textContent).toBe(name);
  });
});

const summaries = (ics: string) =>
  [...ics.matchAll(/^SUMMARY:(.*)\r$/gm)].map(([, summary]) => summary);

describe('toIcs', () => {
  test.each([
    {
      trip: 'a round trip adds its return day',
      route: roundTrip,
      events: ['Utah loop: Arches', 'Utah loop: Zion', 'Utah loop: Drive home'],
    },
    {
      trip: 'a one-way trip adds its drive to the end',
      route: oneWay,
      events: [
        'Utah loop: Arches',
        'Utah loop: Zion',
        'Utah loop: Drive to Las Vegas\\, NV',
      ],
    },
    {
      trip: 'a round trip that drives home after its last park adds no day',
      route: roundTripHomeSameDay,
      events: ['Utah loop: Arches', 'Utah loop: Zion'],
    },
    {
      trip: 'a trip whose route has not loaded adds no day',
      route: undefined,
      events: ['Utah loop: Arches', 'Utah loop: Zion'],
    },
  ])('$trip', ({ route, events }) => {
    const ics = toIcs({
      tripId: 'trip-1',
      title: 'Utah loop',
      days: utahDays,
      route,
    });

    expect(summaries(ics)).toEqual(events);
    expect(ics.match(/DTSTART;VALUE=DATE:\d+/g)).toEqual(
      ['20261215', '20261216', '20261217']
        .slice(0, events.length)
        .map((date) => `DTSTART;VALUE=DATE:${date}`),
    );
    if (events.length === 3) {
      expect(ics).toContain('UID:trip-1-20261217@trailblzrs\r\n');
      expect(ics).toContain('DTEND;VALUE=DATE:20261218\r\n');
    }
  });

  test('emits one all-day event per day with next-day DTEND and CRLF', () => {
    const days = [
      tripDay('2026-12-06', ['Yosemite', 'Sequoia']),
      tripDay('2026-12-07', []),
    ];

    const ics = toIcs({ tripId: 'trip-1', title: 'Sierra', days });

    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2);
    expect(ics).toContain('PRODID:-//Trailblzrs//EN');
    expect(ics).toContain('DTSTART;VALUE=DATE:20261206\r\n');
    expect(ics).toContain('DTEND;VALUE=DATE:20261207\r\n');
    expect(summaries(ics)).toEqual(['Sierra: Yosemite\\, Sequoia', 'Sierra']);
    expect(ics).toContain('UID:trip-1-20261206@trailblzrs\r\n');
    expect(ics).toContain('UID:trip-1-20261207@trailblzrs\r\n');
    expect(ics.replace(/\r\n/g, '')).not.toMatch(/[\r\n]/);
  });

  test('DTEND rolls over month end', () => {
    const ics = toIcs({
      tripId: 'trip-1',
      title: 'Sierra',
      days: [tripDay('2026-12-31', ['Yosemite'])],
    });

    expect(ics).toContain('DTSTART;VALUE=DATE:20261231\r\n');
    expect(ics).toContain('DTEND;VALUE=DATE:20270101\r\n');
  });
});

describe('exportFileName', () => {
  test.each([
    { name: 'Utah loop', file: 'utah-loop-2026-12-15.gpx' },
    {
      name: '  Zion & Bryce: Spring!  ',
      file: 'zion-and-bryce-spring-2026-12-15.gpx',
    },
    { name: 'Café Ñandú', file: 'cafe-nandu-2026-12-15.gpx' },
    { name: 'Zion_Bryce day.2', file: 'zion-bryce-day-2-2026-12-15.gpx' },
    { name: '../../etc/passwd', file: 'etcpasswd-2026-12-15.gpx' },
    { name: '🏜️ ★', file: '2026-12-15.gpx' },
    { name: '', file: '2026-12-15.gpx' },
    { name: undefined, file: '2026-12-15.gpx' },
  ])('names the file for $name as $file', ({ name, file }) => {
    expect(exportFileName(name, '2026-12-15', 'gpx')).toBe(file);
  });
});

describe('toExportStops', () => {
  const park = (parkId: string, name: string, geolocation?: object) => ({
    parkId,
    name,
    activities: [],
    topics: [],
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
