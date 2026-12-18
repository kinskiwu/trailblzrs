import type { ChangeEvent } from 'react';
import { useParksFilters } from '../hooks/useParksFilters';
import type { SortBy } from '../queries/parks';
import styles from './ParksSort.module.css';

const ParksSort = () => {
  const { sortBy, setSortBy } = useParksFilters();

  return (
    <select
      className={styles.select}
      aria-label='Sort by'
      value={sortBy}
      onChange={(e: ChangeEvent<HTMLSelectElement>) =>
        setSortBy(e.target.value as SortBy)
      }
    >
      <option value='name'>Sort: Name</option>
      <option value='activities'>Sort: Activities</option>
    </select>
  );
};

export default ParksSort;
