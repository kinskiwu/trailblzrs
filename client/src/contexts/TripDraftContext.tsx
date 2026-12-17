import { createContext, use, useReducer, type ReactNode } from 'react';
import { EMPTY_DRAFT, tripDraftReducer } from './tripDraftReducer';

export interface TripDraftValue {
  pickedParkIds: string[];
  addPick: (parkId: string) => void;
  removePick: (parkId: string) => void;
  clearPicks: () => void;
}

const TripDraftContext = createContext<TripDraftValue | null>(null);

export const useTripDraft = (): TripDraftValue => {
  const value = use(TripDraftContext);
  if (!value)
    throw new Error('useTripDraft must be used within a TripDraftProvider');
  return value;
};

interface TripDraftProviderProps {
  children: ReactNode;
  initialPicks?: string[];
}

export const TripDraftProvider = ({
  children,
  initialPicks = [],
}: TripDraftProviderProps) => {
  const [draft, dispatch] = useReducer(tripDraftReducer, {
    ...EMPTY_DRAFT,
    picks: initialPicks,
  });

  return (
    <TripDraftContext
      value={{
        pickedParkIds: draft.picks,
        addPick: (parkId) => dispatch({ type: 'parkAdded', parkId }),
        removePick: (parkId) => dispatch({ type: 'parkRemoved', parkId }),
        clearPicks: () => dispatch({ type: 'picksCleared' }),
      }}
    >
      {children}
    </TripDraftContext>
  );
};
