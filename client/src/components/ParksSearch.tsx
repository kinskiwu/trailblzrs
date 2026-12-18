import { useParksFilters } from '../hooks/useParksFilters';
import { activeFilterCount } from '../lib/parkFilters';
import { useParkFilterOptions } from '../queries/parks';
import ActionControls from './ActionControls';
import { IconSearch, IconSliders } from './icons';
import Sheet from './Sheet';
import sheetStyles from './Sheet.module.css';
import styles from './ParksSearch.module.css';

interface ParksSearchProps {
  filtersOpen: boolean;
  onFiltersOpenChange: (open: boolean) => void;
}

const ParksSearch = ({
  filtersOpen,
  onFiltersOpenChange,
}: ParksSearchProps) => {
  const { query, setQuery, filters } = useParksFilters();
  const { data: filterOptions, isPlaceholderData } = useParkFilterOptions(
    filters,
    {
      enabled: filtersOpen,
    },
  );

  const filterCount = activeFilterCount(filters);

  const applyLabel =
    filterOptions?.total === undefined || isPlaceholderData
      ? 'Show parks'
      : `Show ${filterOptions.total} ${filterOptions.total === 1 ? 'park' : 'parks'}`;

  return (
    <>
      <div className={styles.search}>
        <IconSearch />
        <input
          type='search'
          className={styles.input}
          aria-label='Search national parks'
          placeholder='Search national parks'
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <button
          type='button'
          className={styles.filter}
          aria-label={filterCount ? `Filters, ${filterCount} on` : 'Filters'}
          aria-haspopup='dialog'
          onClick={() => onFiltersOpenChange(true)}
        >
          <IconSliders />
          {filterCount > 0 && (
            <span
              className={styles.badge}
              aria-hidden='true'
            >
              {filterCount}
            </span>
          )}
        </button>
      </div>
      {filtersOpen && (
        <Sheet
          title='Filters'
          onClose={() => onFiltersOpenChange(false)}
          action={
            <button
              type='button'
              className={sheetStyles.primaryAction}
              onClick={() => onFiltersOpenChange(false)}
            >
              {applyLabel}
            </button>
          }
        >
          <ActionControls
            options={filterOptions?.options}
            isPlaceholder={isPlaceholderData}
          />
        </Sheet>
      )}
    </>
  );
};

export default ParksSearch;
