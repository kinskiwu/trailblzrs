import { createContext, useContext, useState, type ReactNode } from 'react';
import { isStoredRoute, toStoredRoute } from '../lib/storedRoute';
import type {
  ParkSelection,
  StoredRoute,
  Trip,
  TripRoute,
  VehicleSettings,
} from '../types';

export type RouteSettings = Omit<StoredRoute, 'days'>;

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
  const value = useContext(TripDraftContext);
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

  const discardRoute = () => {
    setPlannedRoute(null);
    setEditingRoute(null);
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
  };

  const stopEditing = () => {
    setEditingTripId(null);
    setEditingRouteSettings(null);
    setName('');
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
  };

  const applyPlan = (selections: ParkSelection[], route: TripRoute) => {
    setParkSelections(selections);
    setPlannedRoute(route);
    setEditingRoute(null);
  };

  const addParkSelection = (parkId: string, date: string) => {
    discardRoute();
    setParkSelections((previous) =>
      previous.some((p) => p.parkId === parkId)
        ? previous
        : [...previous, { parkId, visitDate: date }],
    );
  };

  const removeParkSelection = (parkId: string) => {
    discardRoute();
    setParkSelections((previous) =>
      previous.filter((p) => p.parkId !== parkId),
    );
  };

  const clearParkSelections = () => {
    discardRoute();
    setParkSelections([]);
  };

  return (
    <TripDraftContext.Provider
      value={{
        parkSelections,
        addParkSelection,
        removeParkSelection,
        clearParkSelections,
        plannedRoute,
        routeForSave: plannedRoute ? toStoredRoute(plannedRoute) : editingRoute,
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
        startEditing,
        stopEditing,
        resetDraft,
      }}
    >
      {children}
    </TripDraftContext.Provider>
  );
};
