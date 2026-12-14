import type { ChangeEvent } from 'react';
import { useParksFilters } from '../hooks/useParksFilters';
import type { SortBy } from '../queries/parks';
import styles from './ActionControls.module.css';

// Every code that appears in the NPS catalog's `states` lists.
const STATES = [
  'AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'DC', 'FL', 'GA', 'HI', 'ID',
  'IL', 'IN', 'IA', 'KS', 'KY', 'LA', 'ME', 'MD', 'MA', 'MI', 'MN', 'MS', 'MO',
  'MT', 'NE', 'NV', 'NH', 'NJ', 'NM', 'NY', 'NC', 'ND', 'OH', 'OK', 'OR', 'PA',
  'RI', 'SC', 'SD', 'TN', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY',
  'AS', 'GU', 'MP', 'PR', 'VI',
]; // prettier-ignore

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
