import { dayToOpen, isTripInProgress, tripDayDates } from '../src/lib/tripDays';
import type { DatedTripDay, TripRoute } from '../src/types';

const day = (date: string): DatedTripDay => ({
  date,
  parkDetails: [],
  forecastDetails: [],
});

const routeEndingOn = (finalDate: string, withFinalLeg = true): TripRoute =>
  ({
    days: [{ date: '2026-12-10' }, { date: '2026-12-11' }, { date: finalDate }],
    ...(withFinalLeg && { finalLeg: { driveMinutes: 30, distanceMiles: 20 } }),
  }) as unknown as TripRoute;

describe('tripDayDates', () => {
  test.each([
    {
      name: 'the visit dates alone with no route',
      route: undefined,
      expected: ['2026-12-10', '2026-12-11'],
    },
    {
      name: 'the visit dates when the drive home shares the last day',
      route: routeEndingOn('2026-12-11'),
      expected: ['2026-12-10', '2026-12-11'],
    },
    {
      name: 'a day of its own for a drive home after the last visit',
      route: routeEndingOn('2026-12-12'),
      expected: ['2026-12-10', '2026-12-11', '2026-12-12'],
    },
    {
      name: 'no extra day when the route has no final leg',
      route: routeEndingOn('2026-12-12', false),
      expected: ['2026-12-10', '2026-12-11'],
    },
  ])('lists $name', ({ route, expected }) => {
    expect(tripDayDates([day('2026-12-10'), day('2026-12-11')], route)).toEqual(
      expected,
    );
  });
});

describe('dayToOpen', () => {
  const dates = ['2026-12-10', '2026-12-11', '2026-12-13'];

  test.each([
    { today: '2026-12-09', expected: 0, name: 'before the trip' },
    { today: '2026-12-10', expected: 0, name: 'on the first day' },
    { today: '2026-12-11', expected: 1, name: 'on a middle day' },
    { today: '2026-12-12', expected: 1, name: 'on a gap between days' },
    { today: '2026-12-13', expected: 2, name: 'on the last day' },
    { today: '2026-12-14', expected: 0, name: 'after the trip' },
  ])('opens day index $expected $name', ({ today, expected }) => {
    expect(dayToOpen(dates, today)).toBe(expected);
  });
});

describe('isTripInProgress', () => {
  const dates = ['2026-12-10', '2026-12-13'];

  test.each([
    { today: '2026-12-09', expected: false },
    { today: '2026-12-10', expected: true },
    { today: '2026-12-12', expected: true },
    { today: '2026-12-13', expected: true },
    { today: '2026-12-14', expected: false },
  ])('is $expected on $today', ({ today, expected }) => {
    expect(isTripInProgress(dates, today)).toBe(expected);
  });

  test('is false for a trip with no dates', () => {
    expect(isTripInProgress([], '2026-12-10')).toBe(false);
  });
});
