import { useQueries, useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router';
import { useApi } from '../api/ApiProvider';
import type { ParksPageQuery } from '../api/ParksApi';
import type { Park, ParkAlert } from '../types';

export type SortBy = 'name' | 'activities';

const PARKS_STALE_MS = 5 * 60 * 1000;

export const useParksPage = ({ page, state }: ParksPageQuery) => {
  const { parks } = useApi();
  return useQuery({
    queryKey: ['parks', { page, state }],
    queryFn: () => parks.getParks({ page, state }),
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

export const filterParks = (parks: Park[], query: string): Park[] => {
  const needle = query.trim().toLowerCase();
  return needle
    ? parks.filter((park) =>
        [park.name, park.city, park.state].some((field) =>
          field?.toLowerCase().includes(needle),
        ),
      )
    : parks;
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

  return {
    page: parsePage(params.get('page')),
    state: params.get('state'),
    query: params.get('q') ?? '',
    sortBy: (params.get('sort') === 'activities'
      ? 'activities'
      : 'name') as SortBy,
    setPage: (page: number) => update({ page: page > 1 ? String(page) : null }),
    setState: (state: string | null) => update({ state, page: null }),
    setQuery: (query: string) => update({ q: query }, { replace: true }),
    setSortBy: (sortBy: SortBy) =>
      update({ sort: sortBy === 'name' ? null : sortBy }),
  };
};
