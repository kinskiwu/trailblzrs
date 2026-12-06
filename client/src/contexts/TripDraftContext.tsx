import { createContext, useContext, useState, type ReactNode } from 'react';
import type { ParkSelection } from '../types';

export interface TripDraftValue {
  parkSelections: ParkSelection[];
  addParkSelection: (parkId: string, visitDate: string) => void;
  removeParkSelection: (parkId: string) => void;
  clearParkSelections: () => void;
  visitDate: string | null;
  setVisitDate: (visitDate: string | null) => void;
  currentTripId: string | null;
  setCurrentTripId: (tripId: string | null) => void;
}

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

  const addParkSelection = (parkId: string, date: string) =>
    setParkSelections((previous) =>
      previous.some((p) => p.parkId === parkId)
        ? previous
        : [...previous, { parkId, visitDate: date }],
    );

  const removeParkSelection = (parkId: string) =>
    setParkSelections((previous) =>
      previous.filter((p) => p.parkId !== parkId),
    );

  return (
    <TripDraftContext.Provider
      value={{
        parkSelections,
        addParkSelection,
        removeParkSelection,
        clearParkSelections: () => setParkSelections([]),
        visitDate,
        setVisitDate,
        currentTripId,
        setCurrentTripId,
      }}
    >
      {children}
    </TripDraftContext.Provider>
  );
};
