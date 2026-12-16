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
  const vehicle = {
    vehicleId: 1,
    label: '2025 Toyota Sienna',
    mpg: 36,
    fuelType: 'Regular Gasoline',
    passengers: 7,
    pricePerGallon: 3.5,
  };
  const named: Trip = {
    ...opened,
    tripId: 'named',
    name: 'Desert loop',
    vehicle,
  };
  const draftAfter = (...events: TripDraftEvent[]): TripDraft =>
    events.reduce(tripDraftReducer, EMPTY_DRAFT);
  const addArches: TripDraftEvent = {
    type: 'parkAdded',
    parkId: 'arches',
    visitDate: '2026-12-07',
  };
  const removeYose: TripDraftEvent = { type: 'parkRemoved', parkId: 'yose' };
  const editOf = (trip: Trip, liveRoute?: TripRoute): TripDraftEvent => ({
    type: 'editStarted',
    trip,
    liveRoute,
  });
  const retyped: TripDraftEvent = { type: 'nameTyped', name: 'Desert loop' };
  const rechosen: TripDraftEvent = { type: 'vehicleChosen', vehicle };
  const replanned: TripDraftEvent = {
    type: 'planFormEdited',
    changes: { maxDriveHours: 3 },
  };

  const cases: [string, TripDraft, boolean][] = [
    ['an empty draft', draftAfter(), false],
    ['picks, not editing', draftAfter(addArches), true],
    ['a name typed, no picks, not editing', draftAfter(retyped), true],
    [
      'a park added then removed, not editing',
      draftAfter(addArches, {
        type: 'parkRemoved',
        parkId: 'arches',
      }),
      false,
    ],
    [
      'a vehicle left after a saved trip',
      draftAfter(
        addArches,
        rechosen,
        { type: 'editCancelled' },
        {
          type: 'picksCleared',
        },
      ),
      false,
    ],
    [
      'a vehicle carried over from a cancelled edit, a park added then removed',
      draftAfter(
        editOf(named),
        { type: 'editCancelled' },
        { type: 'picksCleared' },
        addArches,
        { type: 'parkRemoved', parkId: 'arches' },
      ),
      false,
    ],
    [
      'a visit date typed, not editing',
      draftAfter({
        type: 'visitDateEdited',
        changes: { date: '2026-12-08', typed: '2026-12-08' },
      }),
      false,
    ],
    ['an edit, untouched', draftAfter(editOf(opened)), false],
    [
      'an edit started with its live route, untouched',
      draftAfter(editOf(opened, live)),
      false,
    ],
    [
      'an edit, untouched, after a 412 rebased it',
      draftAfter(editOf(opened), { type: 'editRebased', revision: 3 }),
      false,
    ],
    [
      'an edit with a visit date typed',
      draftAfter(editOf(opened), {
        type: 'visitDateEdited',
        changes: { date: '2026-12-08', typed: '2026-12-08' },
      }),
      false,
    ],
    ['an edit with a park added', draftAfter(editOf(opened), addArches), true],
    [
      'an edit with a park removed',
      draftAfter(editOf(opened), removeYose),
      true,
    ],
    [
      'an edit with the name changed',
      draftAfter(editOf(opened), retyped),
      true,
    ],
    [
      'an edit with the vehicle changed',
      draftAfter(editOf(opened), rechosen),
      true,
    ],
    [
      'an edit with the plan form changed',
      draftAfter(editOf(opened), replanned),
      true,
    ],
    [
      'an edit, changed, after a 412 rebased it',
      draftAfter(editOf(opened), retyped, { type: 'editRebased', revision: 3 }),
      true,
    ],
    [
      'an edit re-planned',
      draftAfter(editOf(opened), {
        type: 'planApplied',
        selections: [{ parkId: 'yose', visitDate: '2026-12-06' }],
        route: live,
      }),
      true,
    ],
    [
      'an edit of a named trip, every park removed',
      draftAfter(editOf(named), removeYose),
      true,
    ],
    ['an edit of a named trip, untouched', draftAfter(editOf(named)), false],
    [
      'a stopped edit, picks cleared',
      draftAfter(
        editOf(named),
        removeYose,
        { type: 'editCancelled' },
        {
          type: 'picksCleared',
        },
      ),
      false,
    ],
  ];

  test.each(cases.map(([name, draft, lost]) => ({ name, draft, lost })))(
    '$name',
    ({ draft, lost }) => {
      expect(draftWouldBeLost(draft)).toBe(lost);
    },
  );
});
