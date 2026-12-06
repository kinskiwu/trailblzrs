import { createContext, useContext, useState, type ReactNode } from 'react';
import type { ParkSelection, Trip, TripRoute, VehicleSettings } from '../types';

export interface TripDraftValue {
  parkSelections: ParkSelection[];
  addParkSelection: (parkId: string, visitDate: string) => void;
  removeParkSelection: (parkId: string) => void;
  clearParkSelections: () => void;
  plannedRoute: TripRoute | null;
  applyPlan: (selections: ParkSelection[], route: TripRoute) => void;
  vehicle: VehicleSettings | null;
  setVehicle: (vehicle: VehicleSettings | null) => void;
  visitDate: string | null;
  setVisitDate: (visitDate: string | null) => void;
  currentTripId: string | null;
  setCurrentTripId: (tripId: string | null) => void;
  editingTripId: string | null;
  startEditing: (trip: Trip) => void;
  stopEditing: () => void;
}

const selectionsOf = (trip: Trip): ParkSelection[] =>
  trip.tripDetails.flatMap((day) =>
    day.parkDetails.map(({ parkId }) => ({ parkId, visitDate: day.date })),
  );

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
  const [vehicle, setVehicle] = useState<VehicleSettings | null>(null);
  const [editingTripId, setEditingTripId] = useState<string | null>(null);

  const startEditing = (trip: Trip) => {
    setParkSelections(selectionsOf(trip));
    setPlannedRoute(trip.route ?? null);
    setVehicle(trip.vehicle ?? null);
    setEditingTripId(trip.tripId);
  };

  const stopEditing = () => setEditingTripId(null);

  const applyPlan = (selections: ParkSelection[], route: TripRoute) => {
    setParkSelections(selections);
    setPlannedRoute(route);
  };

  const addParkSelection = (parkId: string, date: string) => {
    setPlannedRoute(null);
    setParkSelections((previous) =>
      previous.some((p) => p.parkId === parkId)
        ? previous
        : [...previous, { parkId, visitDate: date }],
    );
  };

  const removeParkSelection = (parkId: string) => {
    setPlannedRoute(null);
    setParkSelections((previous) =>
      previous.filter((p) => p.parkId !== parkId),
    );
  };

  const clearParkSelections = () => {
    setPlannedRoute(null);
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
        applyPlan,
        vehicle,
        setVehicle,
        visitDate,
        setVisitDate,
        currentTripId,
        setCurrentTripId,
        editingTripId,
        startEditing,
        stopEditing,
      }}
    >
      {children}
    </TripDraftContext.Provider>
  );
};
