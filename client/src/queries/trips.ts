import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useApi, type Apis } from '../api/ApiProvider';
import type { TripBody } from '../api/TripsApi';
import { whenServiceWorkerControlsPage } from '../lib/serviceWorkerControl';
import { evictOfflineTrip } from '../lib/evictOfflineTrip';
import { useIsOnline } from '../lib/useIsOnline';

export const tripKeys = {
  all: ['trips'] as const,
  list: () => ['trips', 'list'] as const,
  detail: (tripId: string) => ['trips', tripId] as const,
  route: (tripId: string) => ['trips', tripId, 'route'] as const,
};

const tripQueryOptions = (trips: Apis['trips'], tripId: string) => ({
  queryKey: tripKeys.detail(tripId),
  queryFn: () => trips.getTrip(tripId),
  networkMode: 'offlineFirst' as const,
  retry: false,
});

// A saved trip changes only when it is edited, and saving invalidates it.
const TRIP_STALE_MS = 5 * 60 * 1000;

export const useTrip = (tripId: string | null) => {
  const { trips } = useApi();
  return useQuery({
    ...tripQueryOptions(trips, tripId as string),
    enabled: tripId !== null,
    staleTime: TRIP_STALE_MS,
  });
};

// The live route is rebuilt by the server on every open and is never persisted.
export const useTripRoute = (tripId: string | undefined, enabled: boolean) => {
  const { trips } = useApi();
  const online = useIsOnline();
  return useQuery({
    queryKey: tripKeys.route(tripId as string),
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
    queryKey: tripKeys.list(),
    queryFn: () => trips.listTrips(),
    networkMode: 'offlineFirst',
    retry: false,
  });
};

export const useCreateTrip = () => {
  const { trips } = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (parkIds: string[]) =>
      trips.createTrip({
        parkSelections: parkIds.map((parkId) => ({ parkId })),
      }),
    networkMode: 'offlineFirst',
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: tripKeys.list() }),
  });
};

// The detail is only marked stale: the page that saved it already holds the newer state, and a refetch would cost a route call.
export const useUpdateTrip = (tripId: string) => {
  const { trips } = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ body, revision }: { body: TripBody; revision: number }) =>
      trips.updateTrip(tripId, body, revision),
    networkMode: 'offlineFirst',
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({
          queryKey: tripKeys.detail(tripId),
          exact: true,
          refetchType: 'none',
        }),
        queryClient.invalidateQueries({ queryKey: tripKeys.list() }),
      ]),
  });
};

export const useDeleteTrip = () => {
  const { trips } = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (tripId: string) => trips.deleteTrip(tripId),
    onSuccess: (_data, tripId) => {
      queryClient.removeQueries({ queryKey: tripKeys.detail(tripId) });
      void queryClient.invalidateQueries({ queryKey: tripKeys.list() });
      void evictOfflineTrip(tripId);
    },
  });
};

export const useRestoreTrip = () => {
  const { trips } = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (tripId: string) => trips.restoreTrip(tripId),
    onSuccess: (_data, tripId) =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: tripKeys.detail(tripId) }),
        queryClient.invalidateQueries({ queryKey: tripKeys.list() }),
      ]),
  });
};
