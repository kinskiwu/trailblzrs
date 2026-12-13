import { useTripDraft } from '../contexts/TripDraftContext';
import { isInVisitWindow } from '../lib/visitDate';
import Sheet from './Sheet';
import VisitDateField from './VisitDateField';
import styles from './VisitDateSheet.module.css';

interface VisitDateSheetProps {
  onDone: () => void;
  onCancel: () => void;
}

const VisitDateSheet = ({ onDone, onCancel }: VisitDateSheetProps) => {
  const { visitDate } = useTripDraft();
  // eslint-disable-next-line @eslint-react/purity -- the window follows the clock past midnight
  const isReady = visitDate !== null && isInVisitWindow(visitDate, new Date());

  return (
    <Sheet
      title='When are you going?'
      closeLabel='Cancel'
      onClose={onCancel}
    >
      <VisitDateField label='Visit date' />
      <button
        type='button'
        className={styles.done}
        disabled={!isReady}
        onClick={onDone}
      >
        Done
      </button>
    </Sheet>
  );
};

export default VisitDateSheet;
