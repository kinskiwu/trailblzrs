import { exportFileName } from '../src/lib/exportFileName';
import { toIcs } from '../src/lib/exportIcs';
import type { DatedTripDay, TripRoute } from '../src/types';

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

const utahDays = [
  tripDay('2026-12-15', ['Arches']),
  tripDay('2026-12-16', ['Zion']),
];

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
    { name: 'Utah loop', file: 'utah-loop-2026-12-15.ics' },
    {
      name: '  Zion & Bryce: Spring!  ',
      file: 'zion-and-bryce-spring-2026-12-15.ics',
    },
    { name: 'Café Ñandú', file: 'cafe-nandu-2026-12-15.ics' },
    { name: 'Zion_Bryce day.2', file: 'zion-bryce-day-2-2026-12-15.ics' },
    { name: '../../etc/passwd', file: 'etcpasswd-2026-12-15.ics' },
    { name: '🏜️ ★', file: '2026-12-15.ics' },
    { name: '', file: '2026-12-15.ics' },
    { name: undefined, file: '2026-12-15.ics' },
  ])('names the file for $name as $file', ({ name, file }) => {
    expect(exportFileName(name, '2026-12-15', 'ics')).toBe(file);
  });
});
