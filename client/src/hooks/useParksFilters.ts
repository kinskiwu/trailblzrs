import { useSearchParams } from 'react-router';
import { useDebounce } from 'use-debounce';
import type { SortBy } from '../api/ParksApi';
import { mergeSearchParams } from '../lib/mergeSearchParams';
import {
  listCap,
  type ListKey,
  readParkFilters,
  writeParkFilters,
  type ParkFilters,
} from '../lib/parkFilters';

const SEARCH_DEBOUNCE_MS = 250;

export const useParksFilters = () => {
  const [params, setParams] = useSearchParams();

  const update = (
    changes: Record<string, string | null>,
    options?: { replace: boolean },
  ) => setParams((previous) => mergeSearchParams(previous, changes), options);

  const setFilters = (
    changes: Partial<ParkFilters>,
    options?: { replace: boolean },
  ) => setParams((previous) => writeParkFilters(previous, changes), options);

  const urlFilters = readParkFilters(params);
  const [debouncedText] = useDebounce(urlFilters.q.trim(), SEARCH_DEBOUNCE_MS);

  return {
    filters: { ...urlFilters, q: debouncedText },
    searchText: debouncedText || undefined,
    query: urlFilters.q,
    isSearchSettled: debouncedText === urlFilters.q.trim(),
    sortBy: (params.get('sort') === 'activities'
      ? 'activities'
      : 'name') as SortBy,
    setFilters,
    toggleFilter: (key: ListKey, value: string) => {
      const selected = urlFilters[key];
      if (!selected.includes(value))
        return selected.length < listCap(key)
          ? setFilters({ [key]: [...selected, value] })
          : undefined;
      return setFilters({
        [key]: selected.filter((existing) => existing !== value),
      });
    },
    setQuery: (query: string) => setFilters({ q: query }, { replace: true }),
    setSortBy: (sortBy: SortBy) =>
      update({ sort: sortBy === 'name' ? null : sortBy }),
  };
};
