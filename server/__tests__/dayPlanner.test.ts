import { METRES_PER_MILE, planDays } from '../src/services/dayPlanner.js';
import type { Leg } from '../src/types.js';

const leg = (minutes: number, distanceM = 1000): Leg => ({
  durationSec: minutes * 60,
  distanceM,
});

const defaults = {
  startDate: '2026-12-06',
  maxDriveMinutes: 360,
  visitMinutes: 180,
  dayMinutes: 720,
};

test('five short legs fit within the daily limit and fill days in order', () => {
  const { days, daysNeeded } = planDays({
    ...defaults,
    parkIds: ['a', 'b', 'c', 'd', 'e'],
    legs: [leg(30), leg(30), leg(30), leg(30), leg(30)],
  });

  expect(daysNeeded).toBe(days.length);
  expect(days.map((day) => day.parkIds)).toEqual([
    ['a', 'b', 'c'],
    ['d', 'e'],
  ]);
  expect(days.map((day) => day.driveMinutes)).toEqual([90, 60]);
  expect(days.map((day) => day.date)).toEqual(['2026-12-06', '2026-12-07']);
  expect(days.every((day) => !day.longDrive)).toBe(true);
});

test('a leg longer than maxDriveMinutes gets its own day flagged longDrive', () => {
  const { days } = planDays({
    ...defaults,
    parkIds: ['a', 'b', 'c'],
    legs: [leg(60), leg(400), leg(60)],
  });

  expect(days.map((day) => day.parkIds)).toEqual([['a'], ['b'], ['c']]);
  expect(days.map((day) => day.longDrive)).toEqual([false, true, false]);
});

test('visit time closes a day even when drive time fits', () => {
  const { days } = planDays({
    ...defaults,
    parkIds: ['a', 'b', 'c'],
    legs: [leg(67), leg(67), leg(67)],
  });

  expect(days.map((day) => day.parkIds)).toEqual([['a', 'b'], ['c']]);
});

test('the round-trip home leg adds drive to the last day without a park', () => {
  const { days } = planDays({
    ...defaults,
    parkIds: ['a', 'b'],
    legs: [leg(30), leg(30), leg(45)],
  });

  expect(days).toHaveLength(1);
  expect(days[0]?.parkIds).toEqual(['a', 'b']);
  expect(days[0]?.driveMinutes).toBe(105);
});

test('a home leg that fits keeps the last park day without an extra day', () => {
  const { days, daysNeeded } = planDays({
    ...defaults,
    parkIds: ['a', 'b', 'c'],
    legs: [leg(30), leg(30), leg(30), leg(30)],
  });

  expect(daysNeeded).toBe(1);
  expect(days[0]?.driveMinutes).toBe(120);
});

test('a home leg longer than maxDriveMinutes gets its own parkless day flagged longDrive', () => {
  const { days } = planDays({
    ...defaults,
    parkIds: ['a'],
    legs: [leg(60), leg(400)],
  });

  expect(days.map((day) => day.parkIds)).toEqual([['a'], []]);
  expect(days[1]?.longDrive).toBe(true);
});

test('dates advance one calendar day per day across a month end', () => {
  const { days } = planDays({
    ...defaults,
    startDate: '2026-12-30',
    parkIds: ['a', 'b', 'c'],
    legs: [leg(400), leg(400), leg(400)],
  });

  expect(days.map((day) => day.date)).toEqual([
    '2026-12-30',
    '2026-12-31',
    '2027-01-01',
  ]);
});

test('daysNeeded reports 16 when the route needs 16 days', () => {
  const parkIds = Array.from({ length: 16 }, (_, i) => `p${i}`);
  const { days, daysNeeded } = planDays({
    ...defaults,
    parkIds,
    legs: parkIds.map(() => leg(400)),
  });

  expect(daysNeeded).toBe(16);
  expect(days).toHaveLength(16);
});

test('miles are rounded to one decimal', () => {
  const { days } = planDays({
    ...defaults,
    parkIds: ['a', 'b'],
    legs: [
      leg(30, 100 * METRES_PER_MILE + 80),
      leg(30, 50 * METRES_PER_MILE + 80),
    ],
  });

  expect(days[0]?.distanceMiles).toBe(150.1);
});
