import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useApi, type Apis } from '../api/ApiProvider';
import type { TripBody } from '../api/TripsApi';
import { whenServiceWorkerControlsPage } from '../lib/serviceWorkerControl';
import { useTripDraft } from '../contexts/TripDraftContext';
import { evictOfflineTrip } from '../lib/evictOfflineTrip';
import { httpStatusOf } from '../lib/httpStatusOf';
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

export const useSaveTrip = () => {
  const { trips } = useApi();
  const { editingTripId, editingRevision, rebaseEditRevision, name } =
    useTripDraft();
  const queryClient = useQueryClient();

  // A stale save re-bases the draft, so the next save can go through; a failed refetch surfaces instead of the 412.
  const rebaseOn412 = async (tripId: string, saveError: unknown) => {
    if (httpStatusOf(saveError) !== 412) throw saveError;
    const fresh = await queryClient.fetchQuery({
      ...tripQueryOptions(trips, tripId),
      staleTime: 0,
    });
    rebaseEditRevision(fresh.revision);
    throw saveError;
  };

  return useMutation({
    mutationFn: async (body: TripBody) => {
      const named = name.trim() ? { ...body, name: name.trim() } : body;
      if (!editingTripId) return trips.createTrip(named);
      try {
        return await trips.updateTrip(editingTripId, named, editingRevision);
      } catch (error) {
        return rebaseOn412(editingTripId, error);
      }
    },
    networkMode: 'offlineFirst',
    onSuccess: () => queryClient.invalidateQueries({ queryKey: tripKeys.all }),
  });
};

export const useRenameTrip = (tripId: string) => {
  const { trips } = useApi();
  const queryClient = useQueryClient();
  // The detail match is exact so the trip's route query does not refetch its billed Google calls.
  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({
        queryKey: tripKeys.detail(tripId),
        exact: true,
      }),
      queryClient.invalidateQueries({ queryKey: tripKeys.list() }),
    ]);
  return useMutation({
    mutationFn: ({ name, revision }: { name: string; revision: number }) =>
      trips.renameTrip(tripId, name, revision),
    onSuccess: refresh,
    onError: (error) => (httpStatusOf(error) === 412 ? refresh() : undefined),
  });
};

export const useDeleteTrip = () => {
  const { trips } = useApi();
  const { editingTripId, resetDraft } = useTripDraft();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (tripId: string) => trips.deleteTrip(tripId),
    onSuccess: (_data, tripId) => {
      queryClient.removeQueries({ queryKey: tripKeys.detail(tripId) });
      void queryClient.invalidateQueries({ queryKey: tripKeys.list() });
      if (editingTripId === tripId) resetDraft();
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
