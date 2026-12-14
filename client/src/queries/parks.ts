import { keepPreviousData, useQueries, useQuery } from '@tanstack/react-query';
import { useApi } from '../api/ApiProvider';
import type { ParksPageQuery, SortBy } from '../api/ParksApi';
import type { ParkFilters } from '../lib/parkFilters';
import type { Park, ParkAlert } from '../types';

export type { SortBy };

const PARKS_STALE_MS = 5 * 60 * 1000;
const FACILITIES_STALE_MS = 24 * 60 * 60 * 1000;

export const useParksPage = (
  query: ParksPageQuery,
  { enabled = true } = {},
) => {
  const { parks } = useApi();
  return useQuery({
    queryKey: ['parks', 'page', query],
    queryFn: () => parks.getParks(query),
    enabled,
    placeholderData: keepPreviousData,
    staleTime: PARKS_STALE_MS,
    networkMode: 'offlineFirst',
    retry: false,
  });
};

export const useParkPins = (filters: ParkFilters, { enabled = true } = {}) => {
  const { parks } = useApi();
  return useQuery({
    queryKey: ['parks', 'pins', filters],
    queryFn: () => parks.getPins(filters),
    enabled,
    placeholderData: keepPreviousData,
    staleTime: PARKS_STALE_MS,
    networkMode: 'offlineFirst',
    retry: false,
  });
};

export const useParkFilterOptions = (
  filters: ParkFilters,
  { enabled = true } = {},
) => {
  const { parks } = useApi();
  return useQuery({
    queryKey: ['parks', 'filters', filters],
    queryFn: () => parks.getFilterOptions(filters),
    enabled,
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

export const useParkFacilities = (parkId: string) => {
  const { parks } = useApi();
  return useQuery({
    queryKey: ['parks', parkId, 'facilities'],
    queryFn: () => parks.getFacilities(parkId),
    staleTime: FACILITIES_STALE_MS,
    networkMode: 'offlineFirst',
    retry: false,
  });
};

export const sortParks = (parks: Park[], sortBy: SortBy): Park[] =>
  [...parks].sort((a, b) =>
    sortBy === 'activities'
      ? (b.activities?.length ?? 0) - (a.activities?.length ?? 0)
      : (a.name ?? '').localeCompare(b.name ?? ''),
  );
