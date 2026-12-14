import { useEffect, useRef } from 'react';
import { useParksFilters } from '../hooks/useParksFilters';
import { labelOf, PARK_TYPES, SCENERY, type ListKey } from '../lib/parkFilters';
import { useSavedParks } from '../queries/favorites';
import styles from './FilterChipRow.module.css';

const LIST_KEYS: ListKey[] = ['state', 'type', 'act', 'scene'];
const QUICK_TYPE = 'national-park';
const QUICK_SCENE = 'coast';
const QUICK_VALUES: Partial<Record<ListKey, string>> = {
  type: QUICK_TYPE,
  scene: QUICK_SCENE,
};
const FIRST_CHIP = `type:${QUICK_TYPE}`;
const SAVED_CLEAR = 'saved-clear';

const chipLabel = (key: ListKey, value: string) =>
  key === 'type'
    ? labelOf(PARK_TYPES, value)
    : key === 'scene'
      ? labelOf(SCENERY, value)
      : value;

const FilterChipRow = () => {
  const { filters, saved, setFilters, toggleFilter, showSaved, leaveSaved } =
    useParksFilters();
  const savedParks = useSavedParks(saved);
  const rowRef = useRef<HTMLDivElement>(null);
  const focusChip = useRef<string | null>(null);

  useEffect(() => {
    if (!focusChip.current) return;
    rowRef.current
      ?.querySelectorAll<HTMLElement>('[data-chip]')
      .forEach((chip) => {
        if (chip.dataset.chip === focusChip.current) chip.focus();
      });
    focusChip.current = null;
  });

  const act = (focusTarget: string, change: () => void) => {
    focusChip.current = focusTarget;
    change();
  };

  if (saved) {
    const count = savedParks.data?.length;
    return (
      <div
        ref={rowRef}
        className={styles.row}
        role='group'
        aria-label='Saved parks'
      >
        <span className={styles.status}>
          {count === undefined
            ? 'Saved'
            : `Saved · ${count} ${count === 1 ? 'park' : 'parks'}`}
          <span aria-hidden='true'> · </span>
        </span>
        <button
          type='button'
          data-chip={SAVED_CLEAR}
          className={styles.clear}
          onClick={() => act(FIRST_CHIP, leaveSaved)}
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
  const remove = (index: number) => {
    const neighbour = removable[index + 1] ?? removable[index - 1];
    const { key, value } = removable[index];
    act(neighbour ? `${neighbour.key}:${neighbour.value}` : FIRST_CHIP, () =>
      toggleFilter(key, value),
    );
  };

  return (
    <div
      ref={rowRef}
      className={styles.row}
      role='group'
      aria-label='Quick filters'
    >
      <button
        type='button'
        data-chip={FIRST_CHIP}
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
      {removable.map(({ key, value }, index) => {
        const label = chipLabel(key, value);
        return (
          <button
            key={`${key}:${value}`}
            type='button'
            data-chip={`${key}:${value}`}
            className={`${styles.chip} ${styles.removable}`}
            aria-label={`Remove ${label}`}
            onClick={() => remove(index)}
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
            act(FIRST_CHIP, () =>
              setFilters({
                state: [],
                type: [],
                act: [],
                scene: [],
                free: false,
              }),
            )
          }
        >
          Clear all
        </button>
      )}
      <button
        type='button'
        className={styles.chip}
        aria-pressed={false}
        onClick={() => act(SAVED_CLEAR, showSaved)}
      >
        Saved
      </button>
    </div>
  );
};

export default FilterChipRow;
