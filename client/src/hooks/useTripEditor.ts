import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useDebounce } from 'use-debounce';
import { RoutePlanningUnavailableError } from '../api/PlanApi';
import type { TripBody } from '../api/TripsApi';
import { datedDays } from '../lib/datedDays';
import { canPriceFuel, isUsableVehicle } from '../lib/fuel';
import { httpStatusOf } from '../lib/httpStatusOf';
import {
  MAX_PLAN_PARKS,
  MAX_TRIP_DAYS,
  isStoredRoute,
  toStoredRoute,
} from '../lib/storedRoute';
import {
  VISIT_WINDOW_DAYS,
  isInVisitWindow,
  visitDateWindow,
} from '../lib/visitDate';
import { usePlanTrip, useSavedPlace } from '../queries/plan';
import { tripKeys, useTripRoute, useUpdateTrip } from '../queries/trips';
import { useDefaultVehicle, useTripVehicle } from '../queries/vehicles';
import type {
  ParkSelection,
  Place,
  PlanRequest,
  PlanResult,
  StoredRoute,
  Trip,
  VehicleSettings,
} from '../types';

export const SETTLE_MS = 800;

const DEFAULT_DRIVE_HOURS = 6;

export const ROUTING_UNAVAILABLE =
  'Route planning is down for now. Your changes are saved without a route.';
const ROUTE_FAILED = "Couldn't plan the route. Change a stop to try again.";
const LEAVE_ON_OUT_OF_WINDOW = `Pick a Leave on date within the next ${VISIT_WINDOW_DAYS} days to plan the route.`;
const TOO_MANY_PARKS = `Pick ${MAX_PLAN_PARKS} parks or fewer to plan the route.`;
const tooManyDays = (days: number) =>
  `This trip needs ${days} days; the limit is ${MAX_TRIP_DAYS}. Remove a park or raise the daily drive limit.`;

export interface TripForm {
  parkIds: string[];
  leaveOn: string;
  start: Place | null;
  end: Place | null;
  roundTrip: boolean;
  maxDriveHours: number;
  vehicle: VehicleSettings | null;
  vehicleSource: 'default' | 'trip' | 'edit';
  feesAndTolls?: number;
  name: string;
}

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error' | 'stale';

interface PlannedRoute {
  key: string;
  selections: ParkSelection[];
  route: StoredRoute;
}

const parkIdsOf = (trip: Trip) => [
  ...new Set(
    trip.tripDetails.flatMap((day) =>
      day.parkDetails.map(({ parkId }) => parkId),
    ),
  ),
];

const selectionsOf = (trip: Trip): ParkSelection[] =>
  trip.tripDetails.flatMap((day) =>
    day.parkDetails.map(({ parkId }) => ({ parkId, visitDate: day.date })),
  );

const routeKey = (
  parkIds: string[],
  leaveOn: string,
  startPlaceId: string | undefined,
  endPlaceId: string | undefined,
  roundTrip: boolean,
  maxDriveHours: number,
) =>
  JSON.stringify([
    parkIds,
    leaveOn,
    startPlaceId,
    roundTrip ? null : endPlaceId,
    roundTrip,
    maxDriveHours,
  ]);

const routeKeyOf = (form: TripForm) =>
  routeKey(
    form.parkIds,
    form.leaveOn,
    form.start?.placeId,
    form.end?.placeId,
    form.roundTrip,
    form.maxDriveHours,
  );

const isReorder = (before: string[], after: string[]) =>
  before.length === after.length &&
  before.join() !== after.join() &&
  before.every((parkId) => after.includes(parkId));

/** The car as the trip stores it, where a price of 0 means the price is unknown. */
const storedVehicle = ({
  vehicle,
  vehicleSource,
}: Pick<TripForm, 'vehicle' | 'vehicleSource'>) => {
  if (!vehicle) return undefined;
  if (canPriceFuel(vehicle)) return vehicle;
  // Left out, the default car comes back with a current price on the next visit.
  if (vehicleSource === 'default') return undefined;
  const unpriced = { ...vehicle, pricePerGallon: 0 };
  return isUsableVehicle(unpriced) ? unpriced : undefined;
};

const formKey = (form: TripForm) =>
  JSON.stringify([
    routeKeyOf(form),
    // The default car and a filled-in price change with no edit, so neither triggers a save.
    form.vehicleSource === 'edit' ? storedVehicle(form) : undefined,
    form.feesAndTolls,
    form.name.trim(),
  ]);

const planRequestOf = (
  form: TripForm,
  keepOrder: boolean,
): PlanRequest | null =>
  form.start && (form.roundTrip || form.end) && form.parkIds.length > 0
    ? {
        start: form.start,
        ...(form.roundTrip || !form.end ? {} : { end: form.end }),
        roundTrip: form.roundTrip,
        parkIds: form.parkIds,
        startDate: form.leaveOn,
        maxDriveHours: form.maxDriveHours,
        keepOrder,
      }
    : null;

const blockerOf = (request: PlanRequest, now: Date) => {
  if (request.parkIds.length > MAX_PLAN_PARKS) return TOO_MANY_PARKS;
  if (!isInVisitWindow(request.startDate, now)) return LEAVE_ON_OUT_OF_WINDOW;
  return null;
};

/** Keeps the trip saved as the form changes; the route is planned again only when its inputs moved. */
export const useTripEditor = (trip: Trip, addedParkIds: string[]) => {
  const { tripId } = trip;
  const queryClient = useQueryClient();
  const planTrip = usePlanTrip();
  const updateTrip = useUpdateTrip(tripId);
  const defaultVehicle = useDefaultVehicle();
  const tripVehicle = useTripVehicle(trip.vehicle);
  const storedRoute = isStoredRoute(trip.route) ? trip.route : undefined;
  const routeQuery = useTripRoute(tripId, storedRoute !== undefined);
  const liveRoute = routeQuery.data;

  // The route answer carries the start and end places, so the lookups wait for it.
  const waitsForRoute = storedRoute !== undefined && !routeQuery.isFetched;
  const knownPlaces = liveRoute ? [liveRoute.start, liveRoute.end] : [];
  const savedStart = useSavedPlace(
    waitsForRoute ? undefined : storedRoute?.startPlaceId,
    knownPlaces,
  );
  const savedEnd = useSavedPlace(
    waitsForRoute || storedRoute?.roundTrip
      ? undefined
      : storedRoute?.endPlaceId,
    knownPlaces,
  );

  const [edits, setEdits] = useState<Partial<TripForm>>(() =>
    addedParkIds.length
      ? { parkIds: [...new Set([...parkIdsOf(trip), ...addedParkIds])] }
      : {},
  );
  // eslint-disable-next-line @eslint-react/purity -- the default follows the clock past midnight
  const today = visitDateWindow(new Date()).first;
  const savedLeaveOn = datedDays(trip.tripDetails)[0]?.date ?? today;
  const savedForm: TripForm = {
    parkIds: parkIdsOf(trip),
    leaveOn: savedLeaveOn,
    start: savedStart.data ?? null,
    end: savedEnd.data ?? null,
    roundTrip: storedRoute?.roundTrip ?? true,
    maxDriveHours: storedRoute?.maxDriveHours ?? DEFAULT_DRIVE_HOURS,
    vehicle: tripVehicle ?? defaultVehicle.data ?? null,
    vehicleSource: tripVehicle ? 'trip' : 'default',
    feesAndTolls: trip.feesAndTolls,
    name: trip.name ?? '',
  };
  const form: TripForm = { ...savedForm, ...edits };
  const edit = (changes: Partial<TripForm>) => {
    if (changes.parkIds && isReorder(form.parkIds, changes.parkIds))
      manualOrderRef.current = true;
    setEdits((current) => ({
      ...current,
      ...changes,
      ...(changes.vehicle && { vehicleSource: 'edit' }),
    }));
  };

  const lookupFailed = savedStart.isError || savedEnd.isError;
  const ready =
    !waitsForRoute &&
    !savedStart.isLoading &&
    !savedEnd.isLoading &&
    (trip.vehicle !== undefined || defaultVehicle.isFetched) &&
    (!lookupFailed || edits.start !== undefined);

  const latestFormRef = useRef(form);
  const revisionRef = useRef(trip.revision);
  const savedVehicleRef = useRef(trip.vehicle);
  const plannedRef = useRef<PlannedRoute | null>(
    storedRoute
      ? {
          key: routeKey(
            parkIdsOf(trip),
            savedLeaveOn,
            storedRoute.startPlaceId,
            storedRoute.endPlaceId,
            storedRoute.roundTrip,
            storedRoute.maxDriveHours,
          ),
          selections: selectionsOf(trip),
          route: storedRoute,
        }
      : null,
  );
  const savedKeyRef = useRef<string | null>(null);
  const manualOrderRef = useRef(false);
  const chainRef = useRef<Promise<boolean>>(Promise.resolve(true));

  const [status, setStatus] = useState<SaveStatus>('idle');
  const [routeProblem, setRouteProblem] = useState<string | null>(null);

  const planFor = async (
    current: TripForm,
  ): Promise<{ result: PlanResult | null; problem: string | null }> => {
    const request = planRequestOf(
      current,
      plannedRef.current !== null || manualOrderRef.current,
    );
    if (!request) return { result: null, problem: null };
    const blocked = blockerOf(request, new Date());
    if (blocked) return { result: null, problem: blocked };
    try {
      const result = await planTrip.mutateAsync(request);
      return result.daysNeeded > MAX_TRIP_DAYS
        ? { result: null, problem: tooManyDays(result.daysNeeded) }
        : { result, problem: null };
    } catch (error) {
      return {
        result: null,
        problem:
          error instanceof RoutePlanningUnavailableError
            ? ROUTING_UNAVAILABLE
            : ROUTE_FAILED,
      };
    }
  };

  const savedVisitDates = new Map(
    selectionsOf(trip).map(({ parkId, visitDate }) => [parkId, visitDate]),
  );
  const tripHasDates = datedDays(trip.tripDetails).length > 0;
  const visitDateOf = (parkId: string, leaveOn: string) => {
    if (leaveOn !== savedLeaveOn) return leaveOn;
    return savedVisitDates.get(parkId) ?? (tripHasDates ? leaveOn : undefined);
  };

  const reconcile = async (current: TripForm): Promise<boolean> => {
    setStatus('saving');
    const routeIsCurrent = plannedRef.current?.key === routeKeyOf(current);
    const { result, problem } = routeIsCurrent
      ? { result: null, problem: null }
      : await planFor(current);
    setRouteProblem(problem);

    const parkIds = result
      ? result.parkSelections.map(({ parkId }) => parkId)
      : current.parkIds;
    const nextPlanned: PlannedRoute | null = result
      ? {
          key: routeKeyOf({ ...current, parkIds }),
          selections: result.parkSelections,
          route: toStoredRoute(result.route),
        }
      : routeIsCurrent
        ? plannedRef.current
        : null;
    // The server drops a car the body leaves out, so one that cannot be stored yet keeps the last.
    const vehicle = storedVehicle(current) ?? savedVehicleRef.current;
    const name = current.name.trim();
    const body: TripBody = {
      parkSelections:
        nextPlanned?.selections ??
        parkIds.map((parkId) => {
          const visitDate = visitDateOf(parkId, current.leaveOn);
          return visitDate ? { parkId, visitDate } : { parkId };
        }),
      ...(nextPlanned && { route: nextPlanned.route }),
      ...(vehicle && { vehicle }),
      ...(current.feesAndTolls && { feesAndTolls: current.feesAndTolls }),
      ...(name && { name }),
    };

    try {
      const saved = await updateTrip.mutateAsync({
        body,
        revision: revisionRef.current,
      });
      revisionRef.current = saved.revision;
      savedVehicleRef.current = vehicle;
      plannedRef.current = nextPlanned;
      savedKeyRef.current = formKey({ ...current, parkIds });
      if (result)
        queryClient.setQueryData(tripKeys.route(tripId), result.route);
      else if (!nextPlanned)
        queryClient.removeQueries({ queryKey: tripKeys.route(tripId) });
      if (
        parkIds.join() !== current.parkIds.join() &&
        latestFormRef.current.parkIds.join() === current.parkIds.join()
      ) {
        setEdits((now) => ({ ...now, parkIds }));
      }
      setStatus('saved');
      return true;
    } catch (error) {
      setStatus(httpStatusOf(error) === 412 ? 'stale' : 'error');
      return false;
    }
  };

  const saveLatest = () => {
    const job = () => reconcile(latestFormRef.current);
    chainRef.current = chainRef.current.then(job, job);
    return chainRef.current;
  };
  const hasUnsavedChanges = () =>
    savedKeyRef.current !== null &&
    savedKeyRef.current !== formKey(latestFormRef.current);

  const currentKey = formKey(form);
  const [settledKey] = useDebounce(currentKey, SETTLE_MS);

  useEffect(() => {
    latestFormRef.current = form;
  });

  const savedKey = formKey(savedForm);
  useEffect(() => {
    if (ready && savedKeyRef.current === null) savedKeyRef.current = savedKey;
  }, [ready, savedKey]);

  useEffect(() => {
    if (!ready || settledKey !== currentKey) return;
    if (hasUnsavedChanges()) void saveLatest();
    // eslint-disable-next-line @eslint-react/exhaustive-deps -- runs when the form settles or the trip finishes loading, not when helpers change identity
  }, [settledKey, ready]);

  useEffect(() => {
    const savePending = () => {
      if (hasUnsavedChanges()) void saveLatest();
    };
    const saveWhenHidden = () => {
      if (document.visibilityState === 'hidden') savePending();
    };
    document.addEventListener('visibilitychange', saveWhenHidden);
    window.addEventListener('pagehide', savePending);
    return () => {
      document.removeEventListener('visibilitychange', saveWhenHidden);
      window.removeEventListener('pagehide', savePending);
    };
    // eslint-disable-next-line @eslint-react/exhaustive-deps -- the handlers read refs only
  }, []);

  useEffect(
    () => () => {
      if (hasUnsavedChanges()) void saveLatest();
    },
    // eslint-disable-next-line @eslint-react/exhaustive-deps -- the cleanup reads refs only
    [],
  );

  /** Saves what is pending and reports whether the trip is saved. */
  const flush = async () => {
    return hasUnsavedChanges() ? saveLatest() : chainRef.current;
  };

  return {
    form,
    edit,
    ready,
    status,
    isPlanning: planTrip.isPending,
    routeProblem,
    lookupFailed,
    liveRoute,
    storedRoute,
    flush,
  };
};
