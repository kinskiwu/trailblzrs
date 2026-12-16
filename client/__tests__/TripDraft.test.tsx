import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import {
  draftWouldBeLost,
  TripDraftProvider,
  useTripDraft,
} from '../src/contexts/TripDraftContext';
import {
  EMPTY_DRAFT,
  tripDraftReducer,
  type TripDraft,
  type TripDraftEvent,
} from '../src/contexts/tripDraftReducer';
import { toStoredRoute } from '../src/lib/storedRoute';
import type { StoredRoute, Trip, TripRoute } from '../src/types';

const home = { placeId: 'home', label: 'Home', lat: 37.77, lon: -122.42 };

const live: TripRoute = {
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
  ],
};

const stored: StoredRoute = {
  startPlaceId: 'saved-start',
  endPlaceId: 'saved-start',
  roundTrip: true,
  maxDriveHours: 5,
  days: [{ date: '2026-12-06', parkIds: ['yose'] }],
};

const tripWith = (route: Trip['route']): Trip => ({
  tripId: 'abc',
  isOwner: true,
  revision: 0,
  tripDetails: [
    {
      date: '2026-12-06',
      parkDetails: [
        {
          parkId: 'yose',
          parkName: 'Yosemite',
          state: 'CA',
          npsLink: '',
          directions: '',
        },
      ],
      forecastDetails: [],
    },
  ],
  route,
  createdAt: '',
  updatedAt: '',
});

const setup = () =>
  renderHook(() => useTripDraft(), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <TripDraftProvider>{children}</TripDraftProvider>
    ),
  });

describe('trip draft route', () => {
  test('editing a stored-route trip saves that route unchanged', () => {
    const { result } = setup();

    act(() => result.current.startEditing(tripWith(stored)));

    expect(result.current.routeForSave).toEqual(stored);
    expect(result.current.plannedRoute).toBeNull();
  });

  test('editing a legacy-route trip saves no route', () => {
    const { result } = setup();

    act(() =>
      result.current.startEditing(
        tripWith({ days: [{ date: '2026-12-06', parkIds: ['yose'] }] }),
      ),
    );

    expect(result.current.routeForSave).toBeNull();
  });

  test('editing with the live route saves the live route in stored form', () => {
    const { result } = setup();

    act(() => result.current.startEditing(tripWith(stored), live));

    expect(result.current.plannedRoute).toEqual(live);
    expect(result.current.routeForSave).toEqual(toStoredRoute(live));
  });

  test('applying a plan saves the planned route in stored form', () => {
    const { result } = setup();

    act(() =>
      result.current.applyPlan([{ parkId: 'yose', visitDate: 'd' }], live),
    );

    expect(result.current.routeForSave).toEqual(toStoredRoute(live));
  });

  test.each<
    [string, (d: ReturnType<typeof useTripDraft>) => void, StoredRoute['days']]
  >([
    [
      'adding a park',
      (d) => d.addParkSelection('seki', '2026-12-07'),
      [
        { date: '2026-12-06', parkIds: ['yose'] },
        { date: '2026-12-07', parkIds: ['seki'] },
      ],
    ],
    ['removing a park', (d) => d.removeParkSelection('yose'), []],
  ])(
    '%s drops the planned route and saves the route fitted to the parks',
    (_name, change, days) => {
      const { result } = setup();
      act(() => result.current.startEditing(tripWith(stored), live));

      act(() => change(result.current));

      expect(result.current.plannedRoute).toBeNull();
      expect(result.current.routeForSave).toEqual(
        days.length ? { ...toStoredRoute(live), days } : null,
      );
    },
  );

  test('clearing the parks drops both the planned and the editing route', () => {
    const { result } = setup();
    act(() => result.current.startEditing(tripWith(stored), live));

    act(() => result.current.clearParkSelections());
    act(() => result.current.addParkSelection('seki', '2026-12-07'));

    expect(result.current.routeForSave).toBeNull();
    expect(result.current.plannedRoute).toBeNull();
  });
});

describe('trip draft route settings', () => {
  test('editing keeps the stored start, end, trip type and drive limit through a park change', () => {
    const { result } = setup();
    act(() => result.current.startEditing(tripWith(stored), live));

    act(() => result.current.addParkSelection('seki', '2026-12-07'));

    expect(result.current.editingRouteSettings).toEqual({
      startPlaceId: 'saved-start',
      endPlaceId: 'saved-start',
      roundTrip: true,
      maxDriveHours: 5,
    });
  });

  test.each([
    [
      'stopping the edit',
      (d: ReturnType<typeof useTripDraft>) => d.stopEditing(),
    ],
    [
      'resetting the draft',
      (d: ReturnType<typeof useTripDraft>) => d.resetDraft(),
    ],
  ])(
    '%s clears the stored route settings and the plan form',
    (_name, finish) => {
      const { result } = setup();
      act(() => result.current.startEditing(tripWith(stored)));
      act(() =>
        result.current.updatePlanForm({ start: home, maxDriveHours: 3 }),
      );

      act(() => finish(result.current));

      expect(result.current.editingRouteSettings).toBeNull();
      expect(result.current.planForm).toEqual({});
    },
  );
});

describe('draftWouldBeLost', () => {
  const opened = tripWith(stored);
  const draftAfter = (...events: TripDraftEvent[]): TripDraft =>
    events.reduce(tripDraftReducer, EMPTY_DRAFT);
  const addArches: TripDraftEvent = {
    type: 'parkAdded',
    parkId: 'arches',
    visitDate: '2026-12-07',
  };
  const editOf = (trip: Trip): TripDraftEvent => ({
    type: 'editStarted',
    trip,
  });

  test.each<[string, TripDraft, boolean]>([
    ['no picks, not editing', draftAfter(), false],
    [
      'no picks left while editing another trip',
      draftAfter(editOf({ ...opened, tripId: 'other' }), {
        type: 'parkRemoved',
        parkId: 'yose',
      }),
      false,
    ],
    ['picks, not editing', draftAfter(addArches), true],
    [
      'picks, editing another trip',
      draftAfter(editOf({ ...opened, tripId: 'other' })),
      true,
    ],
    ['picks, editing this trip unchanged', draftAfter(editOf(opened)), false],
    [
      'picks, editing this trip with a park added',
      draftAfter(editOf(opened), addArches),
      true,
    ],
    [
      'picks, editing this trip with a park removed',
      draftAfter(editOf(opened), addArches, {
        type: 'parkRemoved',
        parkId: 'yose',
      }),
      true,
    ],
  ])('%s', (_name, draft, lost) => {
    expect(draftWouldBeLost(draft, opened)).toBe(lost);
  });
});
