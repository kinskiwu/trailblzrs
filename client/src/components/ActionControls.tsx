import { useEffect, useId, type ChangeEvent } from 'react';
import { useTripDraft } from '../contexts/TripDraftContext';
import { useParksFilters, type SortBy } from '../queries/parks';
import styles from './ActionControls.module.css';

// Every code that appears in the NPS catalog's `states` lists.
const STATES = [
  'AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'DC', 'FL', 'GA', 'HI', 'ID',
  'IL', 'IN', 'IA', 'KS', 'KY', 'LA', 'ME', 'MD', 'MA', 'MI', 'MN', 'MS', 'MO',
  'MT', 'NE', 'NV', 'NH', 'NJ', 'NM', 'NY', 'NC', 'ND', 'OH', 'OK', 'OR', 'PA',
  'RI', 'SC', 'SD', 'TN', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY',
  'AS', 'GU', 'MP', 'PR', 'VI',
]; // prettier-ignore

const MAX_DAYS_AHEAD = 7;

const toDateInputValue = (date: Date) =>
  [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');

const isBookable = (value: string, first: string, last: string) =>
  value >= first && value <= last;

// Chrome reports each typed year digit as a full date (0002-, 0020-), see #13.
const isCompleteDate = (value: string) =>
  value.length === 'yyyy-mm-dd'.length && !value.startsWith('0');

const VisitDateField = () => {
  const {
    visitDate,
    visitDateField: { typed, outOfRange },
    updateVisitDate,
    closeVisitDateField,
  } = useTripDraft();
  useEffect(() => closeVisitDateField, [closeVisitDateField]);
  const inputId = useId();
  const messageId = useId();

  // eslint-disable-next-line @eslint-react/purity -- bounds follow the clock past midnight
  const today = new Date();
  // eslint-disable-next-line @eslint-react/purity -- bounds follow the clock past midnight
  const lastDay = new Date();
  lastDay.setDate(today.getDate() + MAX_DAYS_AHEAD);
  const firstValue = toDateInputValue(today);
  const lastValue = toDateInputValue(lastDay);

  const rejectOutOfRange = () =>
    updateVisitDate({ date: null, outOfRange: true });

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const { value } = e.target;
    updateVisitDate({ typed: value, outOfRange: false });

    if (!value) updateVisitDate({ date: null });
    else if (isBookable(value, firstValue, lastValue))
      updateVisitDate({ date: value });
    else if (isCompleteDate(value)) rejectOutOfRange();
  };

  const handleBlur = () => {
    if (typed && !isBookable(typed, firstValue, lastValue)) rejectOutOfRange();
  };

  return (
    <div className={styles.field}>
      <label
        htmlFor={inputId}
        className={styles.label}
      >
        Visit date
      </label>
      <input
        id={inputId}
        type='date'
        value={typed}
        min={firstValue}
        max={lastValue}
        aria-invalid={outOfRange || undefined}
        aria-describedby={outOfRange ? messageId : undefined}
        onChange={handleChange}
        onBlur={handleBlur}
      />
      {outOfRange ? (
        <span
          id={messageId}
          role='alert'
          className={styles.error}
        >
          Visit date must be within the next {MAX_DAYS_AHEAD} days
        </span>
      ) : (
        !visitDate && (
          <span className={styles.hint}>Pick a visit date to add parks</span>
        )
      )}
    </div>
  );
};

const ActionControls = () => {
  const { state, setState, sortBy, setSortBy } = useParksFilters();

  return (
    <div className={styles.controls}>
      <label className={styles.field}>
        <span className={styles.label}>State</span>
        <select
          value={state ?? ''}
          onChange={(e: ChangeEvent<HTMLSelectElement>) =>
            setState(e.target.value || null)
          }
        >
          <option value=''>All states</option>
          {STATES.map((code) => (
            <option
              key={code}
              value={code}
            >
              {code}
            </option>
          ))}
        </select>
      </label>

      <VisitDateField />

      <label className={styles.field}>
        <span className={styles.label}>Sort by</span>
        <select
          value={sortBy}
          onChange={(e: ChangeEvent<HTMLSelectElement>) =>
            setSortBy(e.target.value as SortBy)
          }
        >
          <option value='name'>Name</option>
          <option value='activities'>Most activities</option>
        </select>
      </label>
    </div>
  );
};

export default ActionControls;
