import { useTripDraft } from '../contexts/TripDraftContext';

export const useParkToggle = () => {
  const { pickedParkIds, addPick, removePick } = useTripDraft();
  const isSelected = (parkId: string) => pickedParkIds.includes(parkId);
  const toggle = (parkId: string) =>
    isSelected(parkId) ? removePick(parkId) : addPick(parkId);

  return { isSelected, toggle };
};
