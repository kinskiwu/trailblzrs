import { useSearchParams } from 'react-router';
import { useDebounce } from 'use-debounce';
import type { SortBy } from '../api/ParksApi';
import { mergeSearchParams } from '../lib/mergeSearchParams';
import {
  FILTER_KEYS,
  listCap,
  type ListKey,
  readParkFilters,
  writeParkFilters,
  type ParkFilters,
} from '../lib/parkFilters';

const SEARCH_DEBOUNCE_MS = 250;
const NO_FILTERS = Object.fromEntries(FILTER_KEYS.map((key) => [key, null]));

const parsePage = (raw: string | null) => {
  const page = Number(raw);
  return Number.isInteger(page) && page >= 1 ? page : 1;
};

export const useParksFilters = () => {
  const [params, setParams] = useSearchParams();

  const update = (
    changes: Record<string, string | null>,
    options?: { replace: boolean },
  ) => setParams((previous) => mergeSearchParams(previous, changes), options);

  const setFilters = (
    changes: Partial<ParkFilters>,
    options?: { replace: boolean },
  ) =>
    setParams((previous) => {
      const leavingSaved = previous.get('saved') === '1';
      const base = leavingSaved
        ? mergeSearchParams(previous, { ...NO_FILTERS, saved: null })
        : previous;
      return mergeSearchParams(writeParkFilters(base, changes), { page: null });
    }, options);

  const urlFilters = readParkFilters(params);
  const saved = params.get('saved') === '1';
  const [debouncedText] = useDebounce(urlFilters.q.trim(), SEARCH_DEBOUNCE_MS);

  return {
    page: parsePage(params.get('page')),
    filters: { ...urlFilters, q: debouncedText },
    searchText: debouncedText || undefined,
    query: urlFilters.q,
    saved,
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
    setPage: (page: number, options?: { replace: boolean }) =>
      update({ page: page > 1 ? String(page) : null }, options),
    leaveSaved: () => update({ ...NO_FILTERS, saved: null, page: null }),
    showSaved: () => update({ ...NO_FILTERS, saved: '1', page: null }),
    setQuery: (query: string) => setFilters({ q: query }, { replace: !saved }),
    setSortBy: (sortBy: SortBy) =>
      update({ sort: sortBy === 'name' ? null : sortBy, page: null }),
  };
};
