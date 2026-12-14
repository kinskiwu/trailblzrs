import { useParksFilters } from '../hooks/useParksFilters';
import { humanizeSlug, type ListKey } from '../lib/parkFilters';
import { useSavedParks } from '../queries/favorites';
import styles from './FilterChipRow.module.css';

const LIST_KEYS: ListKey[] = ['state', 'type', 'act', 'scene'];
const QUICK_TYPE = 'national-park';
const QUICK_SCENE = 'coast';
const QUICK_VALUES: Partial<Record<ListKey, string>> = {
  type: QUICK_TYPE,
  scene: QUICK_SCENE,
};

const FilterChipRow = () => {
  const { filters, saved, setFilters, toggleFilter, showSaved, leaveSaved } =
    useParksFilters();
  const savedParks = useSavedParks(saved);

  if (saved) {
    const count = savedParks.data?.length;
    return (
      <div
        className={styles.row}
        role='group'
        aria-label='Saved parks'
      >
        <span className={styles.status}>
          {count === undefined
            ? 'Saved'
            : `Saved · ${count} ${count === 1 ? 'park' : 'parks'}`}
        </span>
        <button
          type='button'
          className={styles.clear}
          onClick={leaveSaved}
        >
          Clear
        </button>
      </div>
    );
  }

  const removable = LIST_KEYS.flatMap((key) =>
    filters[key]
      .filter((value) => value !== QUICK_VALUES[key])
      .map((value) => ({ key, value })),
  );
  const anyActive =
    filters.free || LIST_KEYS.some((key) => filters[key].length > 0);

  return (
    <div
      className={styles.row}
      role='group'
      aria-label='Quick filters'
    >
      <button
        type='button'
        className={styles.chip}
        aria-pressed={filters.type.includes(QUICK_TYPE)}
        onClick={() => toggleFilter('type', QUICK_TYPE)}
      >
        National Parks
      </button>
      <button
        type='button'
        className={styles.chip}
        aria-pressed={filters.free}
        onClick={() => setFilters({ free: !filters.free })}
      >
        No entrance fee
      </button>
      <button
        type='button'
        className={styles.chip}
        aria-pressed={filters.scene.includes(QUICK_SCENE)}
        onClick={() => toggleFilter('scene', QUICK_SCENE)}
      >
        Coast
      </button>
      {removable.map(({ key, value }) => {
        const label =
          key === 'state' || key === 'act' ? value : humanizeSlug(value);
        return (
          <button
            key={`${key}:${value}`}
            type='button'
            className={`${styles.chip} ${styles.removable}`}
            aria-label={`Remove ${label}`}
            onClick={() => toggleFilter(key, value)}
          >
            {label} <span aria-hidden='true'>×</span>
          </button>
        );
      })}
      {anyActive && (
        <button
          type='button'
          className={styles.clear}
          onClick={() =>
            setFilters({ state: [], type: [], act: [], scene: [], free: false })
          }
        >
          Clear all
        </button>
      )}
      <button
        type='button'
        className={styles.chip}
        aria-pressed={false}
        onClick={showSaved}
      >
        Saved
      </button>
    </div>
  );
};

export default FilterChipRow;
