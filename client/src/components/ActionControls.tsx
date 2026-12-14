import type { ChangeEvent } from 'react';
import { useParksFilters } from '../hooks/useParksFilters';
import { STATE_CODES } from '../lib/parkFilters';
import type { SortBy } from '../queries/parks';
import styles from './ActionControls.module.css';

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
          {STATE_CODES.map((code) => (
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
