import { isStoredRoute, toStoredRoute } from '../lib/storedRoute';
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
  maxDriveHours?: number;
  vehicle?: VehicleSettings;
}

/** The visit date field's text beside the date it resolved to. */
export interface VisitDateEntry {
  date: string | null;
  typed: string;
  outOfRange: boolean;
}

export interface TripDraft {
  picks: ParkSelection[];
  visitDate: VisitDateEntry;
  details: { vehicle: VehicleSettings | null; name: string };
  route: { planned: TripRoute | null; stored: StoredRoute | null };
  editing: {
    tripId: string;
    revision: number;
    routeSettings: RouteSettings | null;
  } | null;
  planForm: PlanForm;
  /** Set by any change to saved trip data; cleared when the draft starts an edit, ends one or resets. */
  unsaved: boolean;
}

export type TripDraftEvent =
  | { type: 'parkAdded'; parkId: string; visitDate: string }
  | { type: 'parkRemoved'; parkId: string }
  | { type: 'picksCleared' }
  | { type: 'planApplied'; selections: ParkSelection[]; route: TripRoute }
  | { type: 'editStarted'; trip: Trip; liveRoute?: TripRoute }
  | { type: 'editRebased'; revision: number }
  | { type: 'editCancelled' }
  | { type: 'draftReset' }
  | { type: 'visitDateEdited'; changes: Partial<VisitDateEntry> }
  | { type: 'visitDateFieldClosed' }
  | { type: 'vehicleChosen'; vehicle: VehicleSettings | null }
  | { type: 'nameTyped'; name: string }
  | { type: 'planFormEdited'; changes: PlanForm };

export const EMPTY_DRAFT: TripDraft = {
  picks: [],
  visitDate: { date: null, typed: '', outOfRange: false },
  details: { vehicle: null, name: '' },
  route: { planned: null, stored: null },
  editing: null,
  planForm: {},
  unsaved: false,
};

export const savedRouteOf = ({
  planned,
  stored,
}: TripDraft['route']): StoredRoute | null =>
  planned ? toStoredRoute(planned) : stored;

export const selectionsOf = (trip: Trip): ParkSelection[] =>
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

// The live route no longer matches the parks, but its stored form still saves without re-planning.
const keepStoredRoute = (route: TripDraft['route']): TripDraft['route'] => ({
  planned: null,
  stored: savedRouteOf(route),
});

export const tripDraftReducer = (
  draft: TripDraft,
  event: TripDraftEvent,
): TripDraft => {
  switch (event.type) {
    case 'parkAdded': {
      const isNew = !draft.picks.some(({ parkId }) => parkId === event.parkId);
      return {
        ...draft,
        route: keepStoredRoute(draft.route),
        picks: isNew
          ? [
              ...draft.picks,
              { parkId: event.parkId, visitDate: event.visitDate },
            ]
          : draft.picks,
        unsaved: draft.unsaved || isNew,
      };
    }
    case 'parkRemoved':
      return {
        ...draft,
        route: keepStoredRoute(draft.route),
        picks: draft.picks.filter(({ parkId }) => parkId !== event.parkId),
        unsaved: true,
      };
    case 'picksCleared':
      return { ...draft, picks: [], route: EMPTY_DRAFT.route };
    case 'planApplied':
      return {
        ...draft,
        picks: event.selections,
        route: { planned: event.route, stored: null },
        unsaved: true,
      };
    case 'editStarted': {
      const stored = isStoredRoute(event.trip.route) ? event.trip.route : null;
      return {
        ...draft,
        picks: selectionsOf(event.trip),
        route: { planned: event.liveRoute ?? null, stored },
        editing: {
          tripId: event.trip.tripId,
          revision: event.trip.revision,
          routeSettings: stored && settingsOf(stored),
        },
        details: {
          vehicle: event.trip.vehicle ?? null,
          name: event.trip.name ?? '',
        },
        visitDate: EMPTY_DRAFT.visitDate,
        planForm: EMPTY_DRAFT.planForm,
        unsaved: false,
      };
    }
    case 'editRebased':
      return draft.editing
        ? { ...draft, editing: { ...draft.editing, revision: event.revision } }
        : draft;
    case 'editCancelled':
      return {
        ...draft,
        editing: null,
        details: { ...draft.details, name: '' },
        planForm: EMPTY_DRAFT.planForm,
        unsaved: false,
      };
    case 'draftReset':
      return EMPTY_DRAFT;
    case 'visitDateEdited':
      return { ...draft, visitDate: { ...draft.visitDate, ...event.changes } };
    case 'visitDateFieldClosed':
      return {
        ...draft,
        visitDate: {
          date: draft.visitDate.date,
          typed: draft.visitDate.date ?? '',
          outOfRange: false,
        },
      };
    case 'vehicleChosen':
      return {
        ...draft,
        details: { ...draft.details, vehicle: event.vehicle },
        unsaved: true,
      };
    case 'nameTyped':
      return {
        ...draft,
        details: { ...draft.details, name: event.name },
        unsaved: true,
      };
    case 'planFormEdited':
      return {
        ...draft,
        planForm: { ...draft.planForm, ...event.changes },
        unsaved: true,
      };
  }
};
