import { useTripDraft } from '../contexts/TripDraftContext';
import { isInVisitWindow } from '../lib/visitDate';

export const decideToggle = ({
  isSelected,
  visitDate,
  now,
}: {
  isSelected: boolean;
  visitDate: string | null;
  now: Date;
}): 'add' | 'remove' | 'needDate' => {
  if (isSelected) return 'remove';
  return visitDate && isInVisitWindow(visitDate, now) ? 'add' : 'needDate';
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
  const visitDateOf = (parkId: string) =>
    parkSelections.find((pick) => pick.parkId === parkId)?.visitDate;

  const toggle = (parkId: string) => {
    const decision = decideToggle({
      isSelected: isSelected(parkId),
      visitDate,
      now: new Date(),
    });
    if (decision === 'remove') removeParkSelection(parkId);
    else if (decision === 'add' && visitDate)
      addParkSelection(parkId, visitDate);
    else onNeedVisitDate(parkId);
  };

  return { isSelected, visitDateOf, toggle };
};
