import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useApi } from '../api/ApiProvider';
import type { TripBody } from '../api/TripsApi';
import { useTripDraft } from '../contexts/TripDraftContext';

export const useTrip = (tripId: string | null) => {
  const { trips } = useApi();
  return useQuery({
    queryKey: ['trips', tripId],
    queryFn: () => trips.getTrip(tripId as string),
    enabled: tripId !== null,
    networkMode: 'offlineFirst',
    retry: false,
  });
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
  const { editingTripId } = useTripDraft();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: TripBody) =>
      editingTripId
        ? trips.updateTrip(editingTripId, body)
        : trips.createTrip(body),
    networkMode: 'offlineFirst',
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['trips'] }),
  });
};
