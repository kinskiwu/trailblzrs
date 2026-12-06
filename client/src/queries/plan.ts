import { useMutation, useQuery } from '@tanstack/react-query';
import { useDebounce } from 'use-debounce';
import { useApi } from '../api/ApiProvider';
import type { PlanRequest } from '../types';

const PLACE_SEARCH_DEBOUNCE_MS = 300;
const PLACE_SEARCH_MIN_CHARACTERS = 3;
const PLACE_SEARCH_STALE_MS = 10 * 60 * 1000;

export const usePlanTrip = () => {
  const { plan } = useApi();
  return useMutation({
    mutationFn: (request: PlanRequest) => plan.plan(request),
    networkMode: 'offlineFirst',
  });
};

export const usePlaceSearch = (text: string, enabled: boolean) => {
  const { plan } = useApi();
  const [debouncedText] = useDebounce(text.trim(), PLACE_SEARCH_DEBOUNCE_MS);
  return useQuery({
    queryKey: ['places', debouncedText],
    queryFn: () => plan.searchPlaces(debouncedText),
    enabled: enabled && debouncedText.length >= PLACE_SEARCH_MIN_CHARACTERS,
    staleTime: PLACE_SEARCH_STALE_MS,
    networkMode: 'offlineFirst',
    retry: false,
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
