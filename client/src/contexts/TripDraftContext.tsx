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
  type TripDraft,
  type RouteSettings,
  type VisitDateEntry,
} from './tripDraftReducer';

const pickKeys = (picks: ParkSelection[]): string[] =>
  picks.map(({ parkId, visitDate }) => `${parkId}@${visitDate}`).sort();

const userEditsOf = ({ picks, details, planForm, route }: TripDraft) => ({
  picks: pickKeys(picks),
  details,
  planForm,
  plannedRoute: route.planned,
});

export type DraftLoss = 'picks' | 'changes' | null;

/** What starting to edit `trip` would discard: the picks, other unsaved changes, or nothing. */
const draftLossOf = (
  draft: TripDraft,
  trip: Trip,
  liveRoute?: TripRoute,
): DraftLoss => {
  // A vehicle left from a saved trip is not a draft; with no picks and no edit there is nothing to lose.
  if (!draft.editing && draft.picks.length === 0) return null;
  // The edit of this trip, unchanged, is what `editStarted` would produce; anything else is compared with a blank draft.
  const untouched =
    draft.editing?.tripId === trip.tripId
      ? tripDraftReducer(draft, { type: 'editStarted', trip, liveRoute })
      : EMPTY_DRAFT;
  if (hashKey([userEditsOf(draft)]) === hashKey([userEditsOf(untouched)]))
    return null;
  const picksChanged =
    hashKey(pickKeys(draft.picks)) !== hashKey(pickKeys(untouched.picks));
  return draft.picks.length > 0 && picksChanged ? 'picks' : 'changes';
};

export const draftWouldBeLost = (
  draft: TripDraft,
  trip: Trip,
  liveRoute?: TripRoute,
): boolean => draftLossOf(draft, trip, liveRoute) !== null;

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
  draftLossTo: (trip: Trip, liveRoute?: TripRoute) => DraftLoss;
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
        draftLossTo: (trip, liveRoute) => draftLossOf(draft, trip, liveRoute),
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
