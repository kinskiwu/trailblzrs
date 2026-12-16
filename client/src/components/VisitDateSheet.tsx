import { useState } from 'react';
import { useTripDraft } from '../contexts/TripDraftContext';
import { isInVisitWindow } from '../lib/visitDate';
import Sheet from './Sheet';
import VisitDateField from './VisitDateField';
import sheetStyles from './Sheet.module.css';

interface VisitDateSheetProps {
  onDone: () => void;
  onCancel: () => void;
}

const VisitDateSheet = ({ onDone, onCancel }: VisitDateSheetProps) => {
  const { visitDate, updateVisitDate } = useTripDraft();
  const [dateOnOpen] = useState(visitDate);
  // eslint-disable-next-line @eslint-react/purity -- the window follows the clock past midnight
  const isReady = visitDate !== null && isInVisitWindow(visitDate, new Date());

  const cancel = () => {
    updateVisitDate({ date: dateOnOpen, outOfRange: false });
    onCancel();
  };

  return (
    <Sheet
      title='When are you going?'
      closeLabel='Cancel'
      onClose={cancel}
    >
      <VisitDateField label='Visit date' />
      <button
        type='button'
        className={sheetStyles.primaryAction}
        disabled={!isReady}
        onClick={onDone}
      >
        Done
      </button>
    </Sheet>
  );
};

export default VisitDateSheet;
