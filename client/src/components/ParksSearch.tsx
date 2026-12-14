import { useParksFilters } from '../hooks/useParksFilters';
import { useParkFilterOptions } from '../queries/parks';
import ActionControls from './ActionControls';
import { IconSearch, IconSliders } from './icons';
import Sheet from './Sheet';
import styles from './ParksSearch.module.css';

interface ParksSearchProps {
  filtersOpen: boolean;
  onFiltersOpenChange: (open: boolean) => void;
}

const ParksSearch = ({
  filtersOpen,
  onFiltersOpenChange,
}: ParksSearchProps) => {
  const { query, setQuery, filters, saved } = useParksFilters();
  const { data: filterOptions } = useParkFilterOptions(filters, {
    enabled: filtersOpen,
  });

  if (saved) return null;
  const closeLabel =
    filterOptions?.total === undefined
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
          aria-label='Filters'
          aria-haspopup='dialog'
          onClick={() => onFiltersOpenChange(true)}
        >
          <IconSliders />
        </button>
      </div>
      {filtersOpen && (
        <Sheet
          title='Filters'
          closeLabel={closeLabel}
          onClose={() => onFiltersOpenChange(false)}
        >
          <ActionControls options={filterOptions?.options} />
        </Sheet>
      )}
    </>
  );
};

export default ParksSearch;
