import { useState, type ChangeEvent } from 'react';
import type { ParkFilterOption, ParkFilterOptions } from '../api/ParksApi';
import { useParksFilters } from '../hooks/useParksFilters';
import {
  listCap,
  PARK_TYPES,
  SCENERY,
  STATE_CODES,
  type ListKey,
} from '../lib/parkFilters';
import type { SortBy } from '../queries/parks';
import styles from './ActionControls.module.css';

const TOP_ACTIVITIES = 12;
const FREE_VALUE = '1';

type Choice = Pick<ParkFilterOption, 'value' | 'label'> & { count?: number };

const plain = (values: string[]): Choice[] =>
  values.map((value) => ({ value, label: value }));

const OptionGroup = ({
  legend,
  choices,
  selected,
  limit = Infinity,
  onToggle,
}: {
  legend: string;
  choices: Choice[];
  selected: string[];
  limit?: number;
  onToggle: (value: string) => void;
}) => (
  <fieldset className={styles.group}>
    <legend className={styles.legend}>{legend}</legend>
    <div className={styles.options}>
      {choices.map(({ value, label, count }) => {
        const checked = selected.includes(value);
        return (
          <label
            key={value}
            className={styles.option}
          >
            <input
              type='checkbox'
              className={styles.box}
              checked={checked}
              disabled={!checked && (count === 0 || selected.length >= limit)}
              onChange={() => onToggle(value)}
            />
            <span className={styles.pill}>
              {label}
              {count !== undefined && (
                <>
                  {' '}
                  <span className={styles.count}>{count}</span>
                </>
              )}
            </span>
          </label>
        );
      })}
    </div>
  </fieldset>
);

const activityChoices = (
  acts: ParkFilterOption[],
  selected: string[],
  top: string[],
) =>
  [...top, ...selected.filter((value) => !top.includes(value))].map(
    (value) =>
      acts.find((option) => option.value === value) ?? {
        value,
        label: value,
        count: 0,
      },
  );

const ActionControls = ({
  options,
  isPlaceholder = false,
}: {
  options?: ParkFilterOptions['options'];
  isPlaceholder?: boolean;
}) => {
  const { filters, sortBy, setSortBy, setFilters, toggleFilter } =
    useParksFilters();
  const [topActivities, setTopActivities] = useState<string[]>();
  if (!topActivities && options && !isPlaceholder)
    setTopActivities(
      options.act.slice(0, TOP_ACTIVITIES).map(({ value }) => value),
    );
  const group = (legend: string, key: ListKey, choices: Choice[]) => (
    <OptionGroup
      legend={legend}
      choices={choices}
      selected={filters[key]}
      limit={listCap(key)}
      onToggle={(value) => toggleFilter(key, value)}
    />
  );

  return (
    <div className={styles.controls}>
      {group('Where', 'state', options?.state ?? plain(STATE_CODES))}
      {group('Type', 'type', options?.type ?? PARK_TYPES)}
      {group(
        'Things to do',
        'act',
        options && topActivities
          ? activityChoices(options.act, filters.act, topActivities)
          : plain(filters.act),
      )}
      {group('Scenery', 'scene', options?.scene ?? SCENERY)}
      <OptionGroup
        legend='Practical'
        choices={
          options?.free ?? [{ value: FREE_VALUE, label: 'No entrance fee' }]
        }
        selected={filters.free ? [FREE_VALUE] : []}
        onToggle={() => setFilters({ free: !filters.free })}
      />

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
