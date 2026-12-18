import { useMutation, useQuery } from '@tanstack/react-query';
import { useDebounce } from 'use-debounce';
import { useApi } from '../api/ApiProvider';
import type { Place, PlanRequest } from '../types';

const PLACE_SEARCH_DEBOUNCE_MS = 300;
const PLACE_SEARCH_MIN_CHARACTERS = 3;
const PLACE_SEARCH_STALE_MS = 10 * 60 * 1000;
const RECENT_STARTS_STALE_MS = 5 * 60 * 1000;
const SAVED_PLACE_STALE_MS = 60 * 60 * 1000;

export const usePlanTrip = () => {
  const { plan } = useApi();
  return useMutation({
    mutationFn: (request: PlanRequest) => plan.plan(request),
    networkMode: 'offlineFirst',
  });
};

export const usePlaceSearch = (
  text: string,
  enabled: boolean,
  sessionToken: string,
) => {
  const { plan } = useApi();
  const [debouncedText] = useDebounce(text.trim(), PLACE_SEARCH_DEBOUNCE_MS);
  return useQuery({
    queryKey: ['places', debouncedText, sessionToken],
    queryFn: () => plan.searchPlaces(debouncedText, sessionToken),
    enabled: enabled && debouncedText.length >= PLACE_SEARCH_MIN_CHARACTERS,
    staleTime: PLACE_SEARCH_STALE_MS,
    networkMode: 'offlineFirst',
    retry: false,
  });
};

// Trips store only Google place IDs, so a saved start or end is looked up again to show it.
export const useSavedPlace = (
  placeId: string | undefined,
  knownPlaces: Place[],
) => {
  const { plan } = useApi();
  return useQuery({
    queryKey: ['place', placeId],
    queryFn: () => plan.resolvePlace(placeId as string),
    enabled: placeId !== undefined,
    initialData: () => knownPlaces.find((place) => place.placeId === placeId),
    staleTime: SAVED_PLACE_STALE_MS,
    networkMode: 'offlineFirst',
    retry: false,
  });
};

export const useResolvePlace = () => {
  const { plan } = useApi();
  return useMutation({
    mutationFn: ({
      placeId,
      sessionToken,
    }: {
      placeId: string;
      sessionToken: string;
    }) => plan.resolvePlace(placeId, sessionToken),
    networkMode: 'offlineFirst',
  });
};

export const useReversePlace = () => {
  const { plan } = useApi();
  return useMutation({
    mutationFn: ({ lat, lon }: { lat: number; lon: number }) =>
      plan.reversePlace(lat, lon),
    networkMode: 'offlineFirst',
  });
};

export const useRecentStarts = (enabled: boolean) => {
  const { plan } = useApi();
  return useQuery({
    queryKey: ['recent-starts'],
    queryFn: () => plan.recentStarts(),
    enabled,
    staleTime: RECENT_STARTS_STALE_MS,
    networkMode: 'offlineFirst',
    retry: false,
  });
};
