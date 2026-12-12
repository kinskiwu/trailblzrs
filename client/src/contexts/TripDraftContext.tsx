import { createContext, use, useState, type ReactNode } from 'react';
import {
  fitRouteToSelections,
  isStoredRoute,
  toStoredRoute,
} from '../lib/storedRoute';
import type {
  ParkSelection,
  Place,
  StoredRoute,
  Trip,
  TripRoute,
  VehicleSettings,
} from '../types';

export type RouteSettings = Omit<StoredRoute, 'days'>;

/** The Plan page's inputs; an unset field falls back to the saved route or the default. */
export interface PlanForm {
  start?: Place | null;
  end?: Place | null;
  roundTrip?: boolean;
  startDate?: string;
  maxDriveHours?: number;
  vehicle?: VehicleSettings;
}

const EMPTY_PLAN_FORM: PlanForm = {};

export interface TripDraftValue {
  parkSelections: ParkSelection[];
  addParkSelection: (parkId: string, visitDate: string) => void;
  removeParkSelection: (parkId: string) => void;
  clearParkSelections: () => void;
  plannedRoute: TripRoute | null;
  routeForSave: StoredRoute | null;
  applyPlan: (selections: ParkSelection[], route: TripRoute) => void;
  vehicle: VehicleSettings | null;
  setVehicle: (vehicle: VehicleSettings | null) => void;
  visitDate: string | null;
  setVisitDate: (visitDate: string | null) => void;
  name: string;
  setName: (name: string) => void;
  currentTripId: string | null;
  setCurrentTripId: (tripId: string | null) => void;
  editingTripId: string | null;
  editingRouteSettings: RouteSettings | null;
  planForm: PlanForm;
  updatePlanForm: (changes: PlanForm) => void;
  resetCount: number;
  startEditing: (trip: Trip, liveRoute?: TripRoute) => void;
  stopEditing: () => void;
  resetDraft: () => void;
}

const selectionsOf = (trip: Trip): ParkSelection[] =>
  trip.tripDetails.flatMap((day) =>
    day.parkDetails.map(({ parkId }) => ({ parkId, visitDate: day.date })),
  );

const settingsOf = ({
  startPlaceId,
  endPlaceId,
  roundTrip,
  maxDriveHours,
}: StoredRoute): RouteSettings => ({
  startPlaceId,
  endPlaceId,
  roundTrip,
  maxDriveHours,
});

const TripDraftContext = createContext<TripDraftValue | null>(null);

export const useTripDraft = (): TripDraftValue => {
  const value = use(TripDraftContext);
  if (!value)
    throw new Error('useTripDraft must be used within a TripDraftProvider');
  return value;
};

interface TripDraftProviderProps {
  children: ReactNode;
  initialSelections?: ParkSelection[];
  initialVisitDate?: string | null;
}

export const TripDraftProvider = ({
  children,
  initialSelections = [],
  initialVisitDate = null,
}: TripDraftProviderProps) => {
  const [parkSelections, setParkSelections] =
    useState<ParkSelection[]>(initialSelections);
  const [visitDate, setVisitDate] = useState<string | null>(initialVisitDate);
  const [currentTripId, setCurrentTripId] = useState<string | null>(null);
  const [plannedRoute, setPlannedRoute] = useState<TripRoute | null>(null);
  const [editingRoute, setEditingRoute] = useState<StoredRoute | null>(null);
  const [vehicle, setVehicle] = useState<VehicleSettings | null>(null);
  const [name, setName] = useState('');
  const [editingTripId, setEditingTripId] = useState<string | null>(null);
  const [editingRouteSettings, setEditingRouteSettings] =
    useState<RouteSettings | null>(null);
  const [planForm, setPlanForm] = useState<PlanForm>(EMPTY_PLAN_FORM);
  const [resetCount, setResetCount] = useState(0);

  const updatePlanForm = (changes: PlanForm) =>
    setPlanForm((previous) => ({ ...previous, ...changes }));

  const discardRoute = () => {
    setPlannedRoute(null);
    setEditingRoute(null);
  };

  const savedRoute = plannedRoute ? toStoredRoute(plannedRoute) : editingRoute;

  // The live route no longer matches the parks, but its stored form still saves without re-planning.
  const keepStoredRoute = () => {
    setPlannedRoute(null);
    setEditingRoute(savedRoute);
  };

  const startEditing = (trip: Trip, liveRoute?: TripRoute) => {
    setParkSelections(selectionsOf(trip));
    const storedRoute = isStoredRoute(trip.route) ? trip.route : null;
    setPlannedRoute(liveRoute ?? null);
    setEditingRoute(storedRoute);
    setEditingRouteSettings(storedRoute && settingsOf(storedRoute));
    setVehicle(trip.vehicle ?? null);
    setName(trip.name ?? '');
    setEditingTripId(trip.tripId);
    setPlanForm(EMPTY_PLAN_FORM);
  };

  const stopEditing = () => {
    setEditingTripId(null);
    setEditingRouteSettings(null);
    setName('');
    setPlanForm(EMPTY_PLAN_FORM);
  };

  const resetDraft = () => {
    discardRoute();
    setParkSelections([]);
    setVisitDate(null);
    setCurrentTripId(null);
    setVehicle(null);
    setName('');
    setEditingTripId(null);
    setEditingRouteSettings(null);
    setPlanForm(EMPTY_PLAN_FORM);
    setResetCount((count) => count + 1);
  };

  const applyPlan = (selections: ParkSelection[], route: TripRoute) => {
    setParkSelections(selections);
    setPlannedRoute(route);
    setEditingRoute(null);
  };

  const addParkSelection = (parkId: string, date: string) => {
    keepStoredRoute();
    setParkSelections((previous) =>
      previous.some((p) => p.parkId === parkId)
        ? previous
        : [...previous, { parkId, visitDate: date }],
    );
  };

  const removeParkSelection = (parkId: string) => {
    keepStoredRoute();
    setParkSelections((previous) =>
      previous.filter((p) => p.parkId !== parkId),
    );
  };

  const clearParkSelections = () => {
    discardRoute();
    setParkSelections([]);
  };

  return (
    <TripDraftContext
      value={{
        parkSelections,
        addParkSelection,
        removeParkSelection,
        clearParkSelections,
        plannedRoute,
        routeForSave: savedRoute
          ? fitRouteToSelections(savedRoute, parkSelections)
          : null,
        applyPlan,
        vehicle,
        setVehicle,
        visitDate,
        setVisitDate,
        name,
        setName,
        currentTripId,
        setCurrentTripId,
        editingTripId,
        editingRouteSettings,
        planForm,
        updatePlanForm,
        resetCount,
        startEditing,
        stopEditing,
        resetDraft,
      }}
    >
      {children}
    </TripDraftContext>
  );
};
