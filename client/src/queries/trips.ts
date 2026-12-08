import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useApi, type Apis } from '../api/ApiProvider';
import type { TripBody } from '../api/TripsApi';
import { whenServiceWorkerControlsPage } from '../lib/serviceWorkerControl';
import { useTripDraft } from '../contexts/TripDraftContext';
import { useIsOnline } from '../lib/useIsOnline';

const tripQueryOptions = (trips: Apis['trips'], tripId: string) => ({
  queryKey: ['trips', tripId],
  queryFn: () => trips.getTrip(tripId),
  networkMode: 'offlineFirst' as const,
  retry: false,
});

// A saved trip changes only when it is edited, and saving invalidates it.
const TRIP_STALE_MS = 5 * 60 * 1000;

export const useTrip = (tripId: string | null, fetchIfMissing = true) => {
  const { trips } = useApi();
  return useQuery({
    ...tripQueryOptions(trips, tripId as string),
    enabled: tripId !== null && fetchIfMissing,
    staleTime: TRIP_STALE_MS,
  });
};

// The live route is rebuilt by the server on every open and is never persisted.
export const useTripRoute = (tripId: string | undefined, enabled: boolean) => {
  const { trips } = useApi();
  const online = useIsOnline();
  return useQuery({
    queryKey: ['trips', tripId, 'route'],
    queryFn: () => trips.getTripRoute(tripId as string),
    enabled: enabled && online && tripId !== undefined,
    staleTime: TRIP_STALE_MS,
    retry: false,
  });
};

export const MAX_PREFETCHED_TRIPS = 10;

// Each fetch passes through the service worker, which keeps the response for offline reading.
export const usePrefetchTrips = (tripIds: string[], enabled: boolean) => {
  const { trips } = useApi();
  const queryClient = useQueryClient();
  const idsKey = tripIds.slice(0, MAX_PREFETCHED_TRIPS).join();

  useEffect(() => {
    if (!enabled || !idsKey) return;
    let cancelled = false;
    const run = async () => {
      await whenServiceWorkerControlsPage();
      for (const tripId of idsKey.split(',')) {
        if (cancelled) return;
        await queryClient.prefetchQuery({
          ...tripQueryOptions(trips, tripId),
          staleTime: Infinity,
        });
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [idsKey, enabled, queryClient, trips]);
};

export const useTripList = () => {
  const { trips } = useApi();
  return useQuery({
    queryKey: ['trips', 'list'],
    queryFn: () => trips.listTrips(),
    networkMode: 'offlineFirst',
    retry: false,
  });
};

export const useSaveTrip = () => {
  const { trips } = useApi();
  const { editingTripId, name } = useTripDraft();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: TripBody) => {
      const named = name.trim() ? { ...body, name: name.trim() } : body;
      return editingTripId
        ? trips.updateTrip(editingTripId, named)
        : trips.createTrip(named);
    },
    networkMode: 'offlineFirst',
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['trips'] }),
  });
};
