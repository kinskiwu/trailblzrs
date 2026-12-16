import { hashKey } from '@tanstack/react-query';
import {
  createContext,
  use,
  useCallback,
  useReducer,
  type ReactNode,
} from 'react';
import { fitRouteToSelections } from '../lib/storedRoute';
import type {
  ParkSelection,
  StoredRoute,
  Trip,
  TripRoute,
  VehicleSettings,
} from '../types';
import {
  EMPTY_DRAFT,
  savedRouteOf,
  tripDraftReducer,
  type PlanForm,
  selectionsOf,
  type TripDraft,
  type RouteSettings,
  type VisitDateEntry,
} from './tripDraftReducer';

const pickKeys = (picks: ParkSelection[]): string[] =>
  picks.map(({ parkId, visitDate }) => `${parkId}@${visitDate}`).sort();

// Not trip data: the visit date steers the next added park, and a cancelled or saved edit leaves its vehicle behind.
const withoutCarriedOver = (draft: TripDraft) =>
  hashKey([
    {
      ...draft,
      visitDate: EMPTY_DRAFT.visitDate,
      details: { ...draft.details, vehicle: null },
      unsaved: false,
    },
  ]);

/** True when replacing the draft would discard something the user changed. */
export const draftWouldBeLost = (draft: TripDraft): boolean =>
  draft.editing
    ? draft.unsaved
    : draft.picks.length > 0 ||
      (draft.unsaved &&
        withoutCarriedOver(draft) !== withoutCarriedOver(EMPTY_DRAFT));

export type DraftLoss = 'picks' | 'changes' | null;

const draftLossOf = (draft: TripDraft, trip: Trip): DraftLoss => {
  if (!draftWouldBeLost(draft)) return null;
  const savedParks =
    draft.editing?.tripId === trip.tripId ? pickKeys(selectionsOf(trip)) : [];
  const picksDiffer = hashKey(pickKeys(draft.picks)) !== hashKey(savedParks);
  return draft.picks.length > 0 && picksDiffer ? 'picks' : 'changes';
};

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
  visitDateField: Pick<VisitDateEntry, 'typed' | 'outOfRange'>;
  updateVisitDate: (changes: Partial<VisitDateEntry>) => void;
  closeVisitDateField: () => void;
  name: string;
  setName: (name: string) => void;
  editingTripId: string | null;
  editingRevision: number;
  rebaseEditRevision: (revision: number) => void;
  editingRouteSettings: RouteSettings | null;
  planForm: PlanForm;
  updatePlanForm: (changes: PlanForm) => void;
  draftLossTo: (trip: Trip) => DraftLoss;
  startEditing: (trip: Trip, liveRoute?: TripRoute) => void;
  stopEditing: () => void;
  resetDraft: () => void;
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
  initialSelections?: ParkSelection[];
  initialVisitDate?: string | null;
}

export const TripDraftProvider = ({
  children,
  initialSelections = [],
  initialVisitDate = null,
}: TripDraftProviderProps) => {
  const [draft, dispatch] = useReducer(tripDraftReducer, {
    ...EMPTY_DRAFT,
    picks: initialSelections,
    visitDate: {
      ...EMPTY_DRAFT.visitDate,
      date: initialVisitDate,
      typed: initialVisitDate ?? '',
    },
  });
  const savedRoute = savedRouteOf(draft.route);
  // Stable, so the visit date field closes only on unmount.
  const closeVisitDateField = useCallback(
    () => dispatch({ type: 'visitDateFieldClosed' }),
    [],
  );

  return (
    <TripDraftContext
      value={{
        parkSelections: draft.picks,
        addParkSelection: (parkId, visitDate) =>
          dispatch({ type: 'parkAdded', parkId, visitDate }),
        removeParkSelection: (parkId) =>
          dispatch({ type: 'parkRemoved', parkId }),
        clearParkSelections: () => dispatch({ type: 'picksCleared' }),
        plannedRoute: draft.route.planned,
        routeForSave: savedRoute
          ? fitRouteToSelections(savedRoute, draft.picks)
          : null,
        applyPlan: (selections, route) =>
          dispatch({ type: 'planApplied', selections, route }),
        vehicle: draft.details.vehicle,
        setVehicle: (vehicle) => dispatch({ type: 'vehicleChosen', vehicle }),
        visitDate: draft.visitDate.date,
        visitDateField: {
          typed: draft.visitDate.typed,
          outOfRange: draft.visitDate.outOfRange,
        },
        updateVisitDate: (changes) =>
          dispatch({ type: 'visitDateEdited', changes }),
        closeVisitDateField,
        name: draft.details.name,
        setName: (name) => dispatch({ type: 'nameTyped', name }),
        editingTripId: draft.editing?.tripId ?? null,
        editingRevision: draft.editing?.revision ?? 0,
        rebaseEditRevision: (revision) =>
          dispatch({ type: 'editRebased', revision }),
        editingRouteSettings: draft.editing?.routeSettings ?? null,
        planForm: draft.planForm,
        updatePlanForm: (changes) =>
          dispatch({ type: 'planFormEdited', changes }),
        draftLossTo: (trip) => draftLossOf(draft, trip),
        startEditing: (trip, liveRoute) =>
          dispatch({ type: 'editStarted', trip, liveRoute }),
        stopEditing: () => dispatch({ type: 'editCancelled' }),
        resetDraft: () => dispatch({ type: 'draftReset' }),
      }}
    >
      {children}
    </TripDraftContext>
  );
};
