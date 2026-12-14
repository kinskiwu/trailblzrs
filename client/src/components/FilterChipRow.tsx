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

interface Removable {
  id: string;
  label: string;
  remove: () => void;
}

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

  const removable: Removable[] = [
    ...LIST_KEYS.flatMap((key) =>
      filters[key]
        .filter((value) => value !== QUICK_VALUES[key])
        .map((value) => ({
          id: `${key}:${value}`,
          label: chipLabel(key, value),
          remove: () => toggleFilter(key, value),
        })),
    ),
    ...(filters.camp === 'rv'
      ? [
          {
            id: 'camp:rv',
            label: 'RV camping',
            remove: () => setFilters({ camp: null }),
          },
        ]
      : []),
    ...(filters.winter
      ? [
          {
            id: 'winter',
            label: 'Good in winter',
            remove: () => setFilters({ winter: false }),
          },
        ]
      : []),
  ];
  const anyActive =
    filters.free ||
    filters.camp !== null ||
    filters.pets ||
    filters.winter ||
    LIST_KEYS.some((key) => filters[key].length > 0);
  const remove = (index: number) => {
    const neighbour = removable[index + 1] ?? removable[index - 1];
    act(neighbour?.id ?? FIRST_CHIP, removable[index].remove);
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
        aria-pressed={filters.pets}
        onClick={() => setFilters({ pets: !filters.pets })}
      >
        Dog-friendly
      </button>
      <button
        type='button'
        className={styles.chip}
        aria-pressed={filters.camp === 'any'}
        onClick={() =>
          setFilters({ camp: filters.camp === 'any' ? null : 'any' })
        }
      >
        Camping
      </button>
      <button
        type='button'
        className={styles.chip}
        aria-pressed={filters.scene.includes(QUICK_SCENE)}
        onClick={() => toggleFilter('scene', QUICK_SCENE)}
      >
        Coast
      </button>
      {removable.map(({ id, label }, index) => (
        <button
          key={id}
          type='button'
          data-chip={id}
          className={`${styles.chip} ${styles.removable}`}
          aria-label={`Remove ${label}`}
          onClick={() => remove(index)}
        >
          {label} <span aria-hidden='true'>×</span>
        </button>
      ))}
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
                camp: null,
                pets: false,
                winter: false,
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
