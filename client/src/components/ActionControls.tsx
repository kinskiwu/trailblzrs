import type { ChangeEvent } from 'react';
import type { ParkFilterOption, ParkFilterOptions } from '../api/ParksApi';
import { useParksFilters } from '../hooks/useParksFilters';
import {
  humanizeSlug,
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

const plain = (values: string[], label = (value: string) => value): Choice[] =>
  values.map((value) => ({ value, label: label(value) }));

const OptionGroup = ({
  legend,
  choices,
  selected,
  onToggle,
}: {
  legend: string;
  choices: Choice[];
  selected: string[];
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
              disabled={count === 0 && !checked}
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

const activityChoices = (acts: ParkFilterOption[], selected: string[]) => {
  const top = acts.slice(0, TOP_ACTIVITIES);
  const extra = selected
    .filter((value) => !top.some((option) => option.value === value))
    .map(
      (value) =>
        acts.find((option) => option.value === value) ?? {
          value,
          label: value,
          count: 0,
        },
    );
  return [...top, ...extra];
};

const ActionControls = ({
  options,
}: {
  options?: ParkFilterOptions['options'];
}) => {
  const { filters, sortBy, setSortBy, setFilters, toggleFilter } =
    useParksFilters();
  const group = (legend: string, key: ListKey, choices: Choice[]) => (
    <OptionGroup
      legend={legend}
      choices={choices}
      selected={filters[key]}
      onToggle={(value) => toggleFilter(key, value)}
    />
  );

  return (
    <div className={styles.controls}>
      {group('Where', 'state', options?.state ?? plain(STATE_CODES))}
      {group('Type', 'type', options?.type ?? plain(PARK_TYPES, humanizeSlug))}
      {group(
        'Things to do',
        'act',
        options
          ? activityChoices(options.act, filters.act)
          : plain(filters.act),
      )}
      {group(
        'Scenery',
        'scene',
        options?.scene ?? plain(SCENERY, humanizeSlug),
      )}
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
