import type { ChangeEvent } from 'react';
import { useTripDraft } from '../contexts/TripDraftContext';
import { useParksFilters, type SortBy } from '../queries/parks';
import styles from './ActionControls.module.css';

const STATES = [
  'AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'FL', 'GA', 'HI', 'ID', 'IL',
  'IN', 'IA', 'KS', 'KY', 'LA', 'ME', 'MD', 'MA', 'MI', 'MN', 'MS', 'MO', 'MT',
  'NE', 'NV', 'NH', 'NJ', 'NM', 'NY', 'NC', 'ND', 'OH', 'OK', 'OR', 'PA', 'RI',
  'SC', 'SD', 'TN', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY',
]; // prettier-ignore

const MAX_DAYS_AHEAD = 7;

const toDateInputValue = (date: Date) =>
  [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');

const ActionControls = () => {
  const { visitDate, setVisitDate } = useTripDraft();
  const { state, setState, sortBy, setSortBy } = useParksFilters();

  const today = new Date();
  const lastDay = new Date();
  lastDay.setDate(today.getDate() + MAX_DAYS_AHEAD);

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

      <label className={styles.field}>
        <span className={styles.label}>Visit date</span>
        <input
          type='date'
          value={visitDate ?? ''}
          min={toDateInputValue(today)}
          max={toDateInputValue(lastDay)}
          onChange={(e: ChangeEvent<HTMLInputElement>) =>
            setVisitDate(e.target.value || null)
          }
        />
        {!visitDate && (
          <span className={styles.hint}>Pick a visit date to add parks</span>
        )}
      </label>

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
