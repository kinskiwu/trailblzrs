import {
  isStoredRoute,
  MAX_PLAN_PARKS,
  MAX_TRIP_DAYS,
  toStoredRoute,
} from '../src/lib/storedRoute';
import { visitOrder } from '../src/lib/visitOrder';
import type { LegacyRoute, StoredRoute, TripRoute } from '../src/types';

const home = { placeId: 'home', label: 'Home', lat: 37.77, lon: -122.42 };

const liveRoute: TripRoute = {
  start: home,
  end: home,
  roundTrip: true,
  maxDriveHours: 6,
  geometry: [[-119.5, 37.8]],
  days: [
    {
      date: '2026-12-06',
      parkIds: ['yose'],
      driveMinutes: 120,
      distanceMiles: 100,
      longDrive: false,
    },
    {
      date: '2026-12-07',
      parkIds: ['seki', 'yose'],
      driveMinutes: 90,
      distanceMiles: 60,
      longDrive: true,
    },
  ],
};

describe('toStoredRoute', () => {
  test('keeps the place ids, trip settings and day lists, and nothing Google-derived', () => {
    expect(toStoredRoute(liveRoute)).toEqual({
      startPlaceId: 'home',
      endPlaceId: 'home',
      roundTrip: true,
      maxDriveHours: 6,
      days: [
        { date: '2026-12-06', parkIds: ['yose'] },
        { date: '2026-12-07', parkIds: ['seki', 'yose'] },
      ],
    });
  });
});

describe('isStoredRoute', () => {
  test('is true with a startPlaceId, false for a legacy route and for none', () => {
    const stored: StoredRoute = toStoredRoute(liveRoute);
    const legacy: LegacyRoute = { days: [{ date: '2026-12-06', parkIds: [] }] };

    expect(isStoredRoute(stored)).toBe(true);
    expect(isStoredRoute(legacy)).toBe(false);
    expect(isStoredRoute(undefined)).toBe(false);
  });
});

describe('visitOrder', () => {
  test('lists each park once, in day order, for a stored route', () => {
    expect(visitOrder(toStoredRoute(liveRoute))).toEqual(['yose', 'seki']);
  });
});

test('a plan holds at most 25 parks over at most 14 days', () => {
  expect(MAX_PLAN_PARKS).toBe(25);
  expect(MAX_TRIP_DAYS).toBe(14);
});
