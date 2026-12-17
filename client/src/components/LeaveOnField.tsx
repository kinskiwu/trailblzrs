import { useId, useState, type ChangeEvent } from 'react';
import {
  VISIT_WINDOW_DAYS,
  isInVisitWindow,
  visitDateWindow,
} from '../lib/visitDate';
import styles from './LeaveOnField.module.css';

// Chrome reports each typed year digit as a full date (0002-, 0020-), see #13.
const isCompleteDate = (value: string) =>
  value.length === 'yyyy-mm-dd'.length && !value.startsWith('0');

interface LeaveOnFieldProps {
  value: string;
  onChange: (date: string) => void;
}

const LeaveOnField = ({ value, onChange }: LeaveOnFieldProps) => {
  const [typed, setTyped] = useState(value);
  const [outOfRange, setOutOfRange] = useState(false);
  const inputId = useId();
  const messageId = useId();

  // eslint-disable-next-line @eslint-react/purity -- bounds follow the clock past midnight
  const now = new Date();
  const { first, last } = visitDateWindow(now);

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const next = e.target.value;
    setTyped(next);
    setOutOfRange(false);
    if (isInVisitWindow(next, now)) onChange(next);
    else if (isCompleteDate(next)) setOutOfRange(true);
  };

  const handleBlur = () => {
    if (typed && !isInVisitWindow(typed, now)) setOutOfRange(true);
  };

  return (
    <div className={styles.field}>
      <label
        htmlFor={inputId}
        className={styles.label}
      >
        Leave on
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
          Leave on must be within the next {VISIT_WINDOW_DAYS} days
        </span>
      )}
    </div>
  );
};

export default LeaveOnField;
