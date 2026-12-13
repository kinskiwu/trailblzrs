import { useTripDraft } from '../contexts/TripDraftContext';

export const decideToggle = ({
  isSelected,
  visitDate,
}: {
  isSelected: boolean;
  visitDate: string | null;
}): 'add' | 'remove' | 'needDate' => {
  if (isSelected) return 'remove';
  return visitDate ? 'add' : 'needDate';
};

export const useParkToggle = ({
  onNeedVisitDate,
}: {
  onNeedVisitDate: (parkId: string) => void;
}) => {
  const { parkSelections, addParkSelection, removeParkSelection, visitDate } =
    useTripDraft();
  const isSelected = (parkId: string) =>
    parkSelections.some((pick) => pick.parkId === parkId);

  const toggle = (parkId: string) => {
    const decision = decideToggle({
      isSelected: isSelected(parkId),
      visitDate,
    });
    if (decision === 'remove') removeParkSelection(parkId);
    else if (decision === 'add' && visitDate)
      addParkSelection(parkId, visitDate);
    else onNeedVisitDate(parkId);
  };

  return { isSelected, toggle };
};
