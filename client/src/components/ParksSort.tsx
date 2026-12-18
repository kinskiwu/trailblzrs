import type { ChangeEvent } from 'react';
import { useExploreSort } from '../hooks/useExploreSort';
import type { SortBy } from '../queries/parks';
import { IconSort } from './icons';
import styles from './ParksSort.module.css';

const ParksSort = () => {
  const { sort, choose } = useExploreSort();

  return (
    <span className={styles.sort}>
      <IconSort />
      <select
        className={styles.select}
        aria-label='Sort by'
        value={sort}
        onChange={(e: ChangeEvent<HTMLSelectElement>) =>
          void choose(e.target.value as SortBy)
        }
      >
        <option value='name'>Sort: Name</option>
        <option value='activities'>Sort: Activities</option>
        <option value='nearest'>Sort: Nearest to me</option>
      </select>
    </span>
  );
};

export default ParksSort;
