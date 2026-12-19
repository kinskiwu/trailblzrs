import { arrivalDrive } from '../src/lib/routeDrives';
import type { TripRoute } from '../src/types';

const route = {
  days: [
    {
      date: '2026-12-10',
      driveMinutes: 60,
      distanceMiles: 40,
    },
    {
      date: '2026-12-11',
      driveMinutes: 90,
      distanceMiles: 60,
    },
  ],
  finalLeg: { driveMinutes: 30, distanceMiles: 20 },
} as unknown as TripRoute;

describe('arrivalDrive', () => {
  test.each([
    {
      name: 'a day’s whole drive',
      date: '2026-12-10',
      expected: { driveMinutes: 60, distanceMiles: 40 },
    },
    {
      name: 'the last day’s drive without the final leg, which the day already counts',
      date: '2026-12-11',
      expected: { driveMinutes: 60, distanceMiles: 40 },
    },
  ])('returns $name', ({ date, expected }) => {
    expect(arrivalDrive(route, date)).toMatchObject(expected);
  });

  test('returns nothing for a date with no drive', () => {
    expect(arrivalDrive(route, '2026-12-12')).toBeUndefined();
  });

  test('returns nothing without a route', () => {
    expect(arrivalDrive(undefined, '2026-12-10')).toBeUndefined();
  });
});
