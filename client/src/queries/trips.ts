import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useApi } from '../api/ApiProvider';
import type { TripBody } from '../api/TripsApi';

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

export const useSaveTrip = () => {
  const { trips } = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: TripBody) => trips.createTrip(body),
    networkMode: 'offlineFirst',
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['trips'] }),
  });
};
