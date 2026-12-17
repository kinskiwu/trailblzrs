export interface TripDraft {
  picks: string[];
}

export type TripDraftEvent =
  | { type: 'parkAdded'; parkId: string }
  | { type: 'parkRemoved'; parkId: string }
  | { type: 'picksCleared' };

export const EMPTY_DRAFT: TripDraft = { picks: [] };

export const tripDraftReducer = (
  draft: TripDraft,
  event: TripDraftEvent,
): TripDraft => {
  switch (event.type) {
    case 'parkAdded':
      return draft.picks.includes(event.parkId)
        ? draft
        : { picks: [...draft.picks, event.parkId] };
    case 'parkRemoved':
      return { picks: draft.picks.filter((id) => id !== event.parkId) };
    case 'picksCleared':
      return EMPTY_DRAFT;
  }
};
