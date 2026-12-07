import { toExportStops, toGpx, toIcs } from '../src/lib/exportTrip';
import type { TripDay } from '../src/types';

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
