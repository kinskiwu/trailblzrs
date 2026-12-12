import { keepPreviousData, useQueries, useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router';
import { useDebounce } from 'use-debounce';
import { useApi } from '../api/ApiProvider';
import type { ParkPinsQuery, ParksPageQuery, SortBy } from '../api/ParksApi';
import type { Park, ParkAlert } from '../types';

export type { SortBy };

const PARKS_STALE_MS = 5 * 60 * 1000;
const SEARCH_DEBOUNCE_MS = 250;

export const useParksPage = (
  { page, state, q, sort }: ParksPageQuery,
  { enabled = true } = {},
) => {
  const { parks } = useApi();
  return useQuery({
    queryKey: ['parks', { page, state, q, sort }],
    queryFn: () => parks.getParks({ page, state, q, sort }),
    enabled,
    placeholderData: keepPreviousData,
    staleTime: PARKS_STALE_MS,
    networkMode: 'offlineFirst',
    retry: false,
  });
};

export const useParkPins = ({ state, q }: ParkPinsQuery) => {
  const { parks } = useApi();
  return useQuery({
    queryKey: ['parks', 'pins', { state, q }],
    queryFn: () => parks.getPins({ state, q }),
    placeholderData: keepPreviousData,
    staleTime: PARKS_STALE_MS,
    networkMode: 'offlineFirst',
    retry: false,
  });
};

export const useParksByIds = (parkIds: string[]) => {
  const { parks } = useApi();
  return useQuery({
    queryKey: ['parks', 'byIds', parkIds],
    queryFn: () => parks.getParksByIds(parkIds),
    enabled: parkIds.length > 0,
    placeholderData: keepPreviousData,
    staleTime: PARKS_STALE_MS,
    networkMode: 'offlineFirst',
    retry: false,
  });
};

export const useParkAlerts = (parkIds: string[]) => {
  const { parks } = useApi();
  return useQueries({
    queries: parkIds.map((parkId) => ({
      queryKey: ['parks', parkId, 'alerts'],
      queryFn: () => parks.getAlerts(parkId),
      staleTime: PARKS_STALE_MS,
      networkMode: 'offlineFirst' as const,
      retry: false,
    })),
    combine: (results) =>
      new Map<string, ParkAlert[]>(
        results.flatMap(({ data }, index) =>
          data ? [[parkIds[index], data] as [string, ParkAlert[]]] : [],
        ),
      ),
  });
};

export const sortParks = (parks: Park[], sortBy: SortBy): Park[] =>
  [...parks].sort((a, b) =>
    sortBy === 'activities'
      ? (b.activities?.length ?? 0) - (a.activities?.length ?? 0)
      : (a.name ?? '').localeCompare(b.name ?? ''),
  );

const parsePage = (raw: string | null) => {
  const page = Number(raw);
  return Number.isInteger(page) && page >= 1 ? page : 1;
};

export const useParksFilters = () => {
  const [params, setParams] = useSearchParams();

  const update = (
    changes: Record<string, string | null>,
    options?: { replace: boolean },
  ) =>
    setParams((previous) => {
      const next = new URLSearchParams(previous);
      for (const [key, value] of Object.entries(changes)) {
        if (value) next.set(key, value);
        else next.delete(key);
      }
      return next;
    }, options);

  const query = params.get('q') ?? '';
  const [debouncedText] = useDebounce(query.trim(), SEARCH_DEBOUNCE_MS);

  return {
    page: parsePage(params.get('page')),
    state: params.get('state'),
    query,
    saved: params.get('saved') === '1',
    searchText: debouncedText || undefined,
    isSearchSettled: debouncedText === query.trim(),
    sortBy: (params.get('sort') === 'activities'
      ? 'activities'
      : 'name') as SortBy,
    setPage: (page: number, options?: { replace: boolean }) =>
      update({ page: page > 1 ? String(page) : null }, options),
    setState: (state: string | null) =>
      update({ state, saved: null, page: null }),
    showSaved: () => update({ saved: '1', state: null, page: null }),
    setQuery: (query: string) =>
      update({ q: query, page: null }, { replace: true }),
    setSortBy: (sortBy: SortBy) =>
      update({ sort: sortBy === 'name' ? null : sortBy, page: null }),
  };
};
