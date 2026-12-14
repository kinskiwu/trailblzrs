import {
  EMPTY_DRAFT,
  savedRouteOf,
  tripDraftReducer,
  type TripDraft,
} from '../src/contexts/tripDraftReducer';
import { toStoredRoute } from '../src/lib/storedRoute';
import type {
  StoredRoute,
  Trip,
  TripRoute,
  VehicleSettings,
} from '../src/types';

const home = { placeId: 'home', label: 'Home', lat: 37.77, lon: -122.42 };

const vehicle: VehicleSettings = {
  label: 'Test sedan',
  mpg: 30,
  passengers: 2,
  pricePerGallon: 3.5,
};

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

const trip: Trip = {
  tripId: 'abc',
  isOwner: true,
  revision: 0,
  name: 'Desert loop',
  vehicle,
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
  route: stored,
  createdAt: '',
  updatedAt: '',
};

const planned: TripDraft = {
  ...EMPTY_DRAFT,
  picks: [{ parkId: 'yose', visitDate: '2026-12-06' }],
  route: { planned: live, stored: null },
};

describe('tripDraftReducer', () => {
  test('parkAdded appends the pick once and keeps the route in stored form', () => {
    const added = tripDraftReducer(planned, {
      type: 'parkAdded',
      parkId: 'seki',
      visitDate: '2026-12-07',
    });
    const addedAgain = tripDraftReducer(added, {
      type: 'parkAdded',
      parkId: 'seki',
      visitDate: '2026-12-08',
    });

    expect(added.picks).toEqual([
      { parkId: 'yose', visitDate: '2026-12-06' },
      { parkId: 'seki', visitDate: '2026-12-07' },
    ]);
    expect(addedAgain.picks).toEqual(added.picks);
    expect(added.route).toEqual({ planned: null, stored: toStoredRoute(live) });
  });

  test('parkRemoved drops the pick and keeps the route in stored form', () => {
    const removed = tripDraftReducer(planned, {
      type: 'parkRemoved',
      parkId: 'yose',
    });

    expect(removed.picks).toEqual([]);
    expect(removed.route).toEqual({
      planned: null,
      stored: toStoredRoute(live),
    });
  });

  test('picksCleared drops the picks and both routes and keeps the rest', () => {
    const editing = tripDraftReducer(planned, { type: 'editStarted', trip });

    const cleared = tripDraftReducer(editing, { type: 'picksCleared' });

    expect(cleared.picks).toEqual([]);
    expect(cleared.route).toEqual(EMPTY_DRAFT.route);
    expect(cleared.editing).toEqual(editing.editing);
    expect(cleared.details).toEqual(editing.details);
  });

  test('planApplied sets the picks and the planned route and drops the stored route', () => {
    const applied = tripDraftReducer(
      { ...EMPTY_DRAFT, route: { planned: null, stored } },
      {
        type: 'planApplied',
        selections: [{ parkId: 'yose', visitDate: '2026-12-06' }],
        route: live,
      },
    );

    expect(applied.picks).toEqual([
      { parkId: 'yose', visitDate: '2026-12-06' },
    ]);
    expect(applied.route).toEqual({ planned: live, stored: null });
  });

  test('editStarted loads the trip under editing', () => {
    const started = tripDraftReducer(
      { ...EMPTY_DRAFT, planForm: { maxDriveHours: 3 } },
      { type: 'editStarted', trip, liveRoute: live },
    );

    expect(started.picks).toEqual([
      { parkId: 'yose', visitDate: '2026-12-06' },
    ]);
    expect(started.route).toEqual({ planned: live, stored });
    expect(started.editing).toEqual({
      tripId: 'abc',
      revision: 0,
      routeSettings: {
        startPlaceId: 'saved-start',
        endPlaceId: 'saved-start',
        roundTrip: true,
        maxDriveHours: 5,
      },
    });
    expect(started.details).toEqual({ vehicle, name: 'Desert loop' });
    expect(started.planForm).toEqual({});
  });

  test('editStarted on a trip with a legacy route keeps no stored route or settings', () => {
    const started = tripDraftReducer(EMPTY_DRAFT, {
      type: 'editStarted',
      trip: { ...trip, route: { days: stored.days } },
    });

    expect(started.route).toEqual(EMPTY_DRAFT.route);
    expect(started.editing).toEqual({
      tripId: 'abc',
      revision: 0,
      routeSettings: null,
    });
  });

  test('editCancelled clears editing, the name and the plan form and keeps the rest', () => {
    const started = tripDraftReducer(EMPTY_DRAFT, {
      type: 'editStarted',
      trip,
    });
    const edited = tripDraftReducer(started, {
      type: 'planFormEdited',
      changes: { start: home },
    });

    const cancelled = tripDraftReducer(edited, { type: 'editCancelled' });

    expect(cancelled.editing).toBeNull();
    expect(cancelled.details).toEqual({ vehicle, name: '' });
    expect(cancelled.planForm).toEqual({});
    expect(cancelled.picks).toEqual(edited.picks);
    expect(cancelled.route).toEqual(edited.route);
  });

  test('draftReset returns EMPTY_DRAFT', () => {
    const dirty = tripDraftReducer(
      tripDraftReducer(planned, { type: 'editStarted', trip }),
      {
        type: 'visitDateEdited',
        changes: { date: '2026-12-06', typed: '2026-12-06' },
      },
    );

    expect(tripDraftReducer(dirty, { type: 'draftReset' })).toBe(EMPTY_DRAFT);
  });

  test('visitDateEdited merges into the visit date group', () => {
    const edited = tripDraftReducer(EMPTY_DRAFT, {
      type: 'visitDateEdited',
      changes: { typed: '2026-12-09', outOfRange: true },
    });

    expect(edited.visitDate).toEqual({
      date: null,
      typed: '2026-12-09',
      outOfRange: true,
    });
  });

  test('visitDateFieldClosed shows the stored date and no error on the next open', () => {
    const typed = tripDraftReducer(EMPTY_DRAFT, {
      type: 'visitDateEdited',
      changes: { date: '2026-12-09', typed: '2026-12-0', outOfRange: true },
    });

    const closed = tripDraftReducer(typed, { type: 'visitDateFieldClosed' });

    expect(closed.visitDate).toEqual({
      date: '2026-12-09',
      typed: '2026-12-09',
      outOfRange: false,
    });
  });

  test('vehicleChosen, nameTyped and planFormEdited set their group', () => {
    const events = [
      { type: 'vehicleChosen', vehicle },
      { type: 'nameTyped', name: 'Loop' },
      { type: 'planFormEdited', changes: { start: home } },
      { type: 'planFormEdited', changes: { roundTrip: false } },
    ] as const;

    const draft = events.reduce(tripDraftReducer, EMPTY_DRAFT);

    expect(draft.details).toEqual({ vehicle, name: 'Loop' });
    expect(draft.planForm).toEqual({ start: home, roundTrip: false });
  });
});

describe('savedRouteOf', () => {
  test('prefers the planned route in stored form over the stored route', () => {
    expect(savedRouteOf({ planned: live, stored })).toEqual(
      toStoredRoute(live),
    );
    expect(savedRouteOf({ planned: null, stored })).toBe(stored);
    expect(savedRouteOf(EMPTY_DRAFT.route)).toBeNull();
  });
});
