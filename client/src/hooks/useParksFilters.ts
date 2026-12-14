import { useSearchParams } from 'react-router';
import { useDebounce } from 'use-debounce';
import type { SortBy } from '../api/ParksApi';
import { mergeSearchParams } from '../lib/mergeSearchParams';

const SEARCH_DEBOUNCE_MS = 250;
const FILTER_KEYS = [
  'q',
  'state',
  'type',
  'act',
  'scene',
  'free',
  'camp',
  'pets',
  'winter',
];
const NO_FILTERS = Object.fromEntries(FILTER_KEYS.map((key) => [key, null]));

const parsePage = (raw: string | null) => {
  const page = Number(raw);
  return Number.isInteger(page) && page >= 1 ? page : 1;
};

// Saved shows exactly the saved parks, so a stale link's filters read as empty.
export const readParkFilters = (params: URLSearchParams) =>
  params.get('saved') === '1'
    ? { state: null, query: '' }
    : { state: params.get('state'), query: params.get('q') ?? '' };

export const useParksFilters = () => {
  const [params, setParams] = useSearchParams();

  const update = (
    changes: Record<string, string | null>,
    options?: { replace: boolean },
  ) =>
    setParams((previous) => {
      const leavingSaved =
        previous.get('saved') === '1' && changes.saved === null;
      return mergeSearchParams(previous, {
        ...(leavingSaved && { ...NO_FILTERS, page: null }),
        ...changes,
      });
    }, options);

  const { state, query } = readParkFilters(params);
  const saved = params.get('saved') === '1';
  const [debouncedText] = useDebounce(query.trim(), SEARCH_DEBOUNCE_MS);

  return {
    page: parsePage(params.get('page')),
    state,
    query,
    saved,
    searchText: debouncedText || undefined,
    isSearchSettled: debouncedText === query.trim(),
    sortBy: (params.get('sort') === 'activities'
      ? 'activities'
      : 'name') as SortBy,
    setPage: (page: number, options?: { replace: boolean }) =>
      update({ page: page > 1 ? String(page) : null }, options),
    setState: (state: string | null) =>
      update({ state, saved: null, page: null }),
    showSaved: () => update({ ...NO_FILTERS, saved: '1', page: null }),
    setQuery: (query: string) =>
      update({ q: query, saved: null, page: null }, { replace: !saved }),
    setSortBy: (sortBy: SortBy) =>
      update({ sort: sortBy === 'name' ? null : sortBy, page: null }),
  };
};
