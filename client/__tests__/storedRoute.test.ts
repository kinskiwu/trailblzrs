import {
  fitRouteToSelections,
  isStoredRoute,
  MAX_PLAN_PARKS,
  MAX_TRIP_DAYS,
  toStoredRoute,
} from '../src/lib/storedRoute';
import { visitOrder } from '../src/components/visitOrder';
import type {
  LegacyRoute,
  ParkSelection,
  StoredRoute,
  TripRoute,
} from '../src/types';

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

describe('fitRouteToSelections', () => {
  const route: StoredRoute = {
    startPlaceId: 'home',
    endPlaceId: 'home',
    roundTrip: true,
    maxDriveHours: 6,
    days: [
      { date: '2026-12-06', parkIds: ['yose'] },
      { date: '2026-12-08', parkIds: ['seki', 'kica'] },
    ],
  };
  const pick = (parkId: string, visitDate: string): ParkSelection => ({
    parkId,
    visitDate,
  });
  const routed = [
    pick('yose', '2026-12-06'),
    pick('seki', '2026-12-08'),
    pick('kica', '2026-12-08'),
  ];

  test.each<[string, ParkSelection[], StoredRoute['days'] | null]>([
    ['keeps the days when the parks are unchanged', routed, route.days],
    [
      'adds a park to the end of the day of its visit date',
      [...routed, pick('pinn', '2026-12-08')],
      [
        { date: '2026-12-06', parkIds: ['yose'] },
        { date: '2026-12-08', parkIds: ['seki', 'kica', 'pinn'] },
      ],
    ],
    [
      'adds a park with a new visit date as a new day in date order',
      [...routed, pick('pinn', '2026-12-07')],
      [
        { date: '2026-12-06', parkIds: ['yose'] },
        { date: '2026-12-07', parkIds: ['pinn'] },
        { date: '2026-12-08', parkIds: ['seki', 'kica'] },
      ],
    ],
    [
      'removes a park and drops a day left empty',
      routed.slice(1),
      [{ date: '2026-12-08', parkIds: ['seki', 'kica'] }],
    ],
    ['is null when no park is left', [], null],
    [
      'is null when none of the routed parks is left',
      [pick('pinn', '2026-12-07')],
      null,
    ],
    [
      'is null past the trip day limit',
      [
        ...routed,
        ...Array.from({ length: MAX_TRIP_DAYS - 1 }, (_, index) =>
          pick(`extra-${index}`, `2026-11-${String(index + 10)}`),
        ),
      ],
      null,
    ],
    [
      'is null above the plan limit, which the route rebuild cannot hold',
      [
        ...routed,
        ...Array.from({ length: MAX_PLAN_PARKS - 2 }, (_, index) =>
          pick(`extra-${index}`, '2026-12-09'),
        ),
      ],
      null,
    ],
  ])('%s', (_name, selections, days) => {
    const fitted = fitRouteToSelections(route, selections);

    expect(fitted && fitted.days).toEqual(days);
    if (fitted) expect(fitted).toMatchObject({ startPlaceId: 'home' });
  });
});
