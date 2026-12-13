import { useEffect, useId, type ChangeEvent } from 'react';
import { useTripDraft } from '../contexts/TripDraftContext';
import { VISIT_WINDOW_DAYS, visitDateWindow } from '../lib/visitDate';
import styles from './VisitDateField.module.css';

const isBookable = (value: string, first: string, last: string) =>
  value >= first && value <= last;

// Chrome reports each typed year digit as a full date (0002-, 0020-), see #13.
const isCompleteDate = (value: string) =>
  value.length === 'yyyy-mm-dd'.length && !value.startsWith('0');

const VisitDateField = ({ label }: { label: string }) => {
  const {
    visitDateField: { typed, outOfRange },
    updateVisitDate,
    closeVisitDateField,
  } = useTripDraft();
  useEffect(() => closeVisitDateField, [closeVisitDateField]);
  const inputId = useId();
  const messageId = useId();

  // eslint-disable-next-line @eslint-react/purity -- bounds follow the clock past midnight
  const { first, last } = visitDateWindow(new Date());

  const rejectOutOfRange = () =>
    updateVisitDate({ date: null, outOfRange: true });

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const { value } = e.target;
    updateVisitDate({ typed: value, outOfRange: false });

    if (!value) updateVisitDate({ date: null });
    else if (isBookable(value, first, last)) updateVisitDate({ date: value });
    else if (isCompleteDate(value)) rejectOutOfRange();
  };

  const handleBlur = () => {
    if (typed && !isBookable(typed, first, last)) rejectOutOfRange();
  };

  return (
    <div className={styles.field}>
      <label
        htmlFor={inputId}
        className={styles.label}
      >
        {label}
      </label>
      <input
        id={inputId}
        type='date'
        value={typed}
        min={first}
        max={last}
        aria-invalid={outOfRange || undefined}
        aria-describedby={outOfRange ? messageId : undefined}
        onChange={handleChange}
        onBlur={handleBlur}
      />
      {outOfRange && (
        <span
          id={messageId}
          role='alert'
          className={styles.error}
        >
          {label} must be within the next {VISIT_WINDOW_DAYS} days
        </span>
      )}
    </div>
  );
};

export default VisitDateField;
