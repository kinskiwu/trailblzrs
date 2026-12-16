import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useApi } from '../api/ApiProvider';
import type { Park } from '../types';
import { useParksByIds } from './parks';

const FAVORITES_KEY = ['favorites'];
const TOGGLE_KEY = ['favorites', 'toggle'];
const FAVORITES_STALE_MS = 5 * 60 * 1000;

const TOO_MANY_SAVES = 'Too many saves. Wait a minute and try again.';
const PARK_GONE = 'That park is no longer available.';
const SAVE_FAILED = "Couldn't save this park. Try again.";

const MESSAGE_BY_STATUS: Record<number, string> = {
  429: TOO_MANY_SAVES,
  404: PARK_GONE,
};

export const favoriteFailureMessage = (error: unknown): string => {
  const status = (error as { response?: { status?: number } })?.response
    ?.status;
  return (status && MESSAGE_BY_STATUS[status]) || SAVE_FAILED;
};

export const useFavorites = () => {
  const { favorites } = useApi();
  return useQuery({
    queryKey: FAVORITES_KEY,
    queryFn: () => favorites.list(),
    staleTime: FAVORITES_STALE_MS,
    networkMode: 'offlineFirst',
    retry: false,
  });
};

interface Toggle {
  parkId: string;
  saved: boolean;
}

export const useToggleFavorite = () => {
  const { favorites } = useApi();
  const queryClient = useQueryClient();

  const setSaved = ({ parkId, saved }: Toggle) =>
    queryClient.setQueryData<string[]>(
      FAVORITES_KEY,
      (ids) =>
        ids &&
        (saved
          ? [...ids.filter((id) => id !== parkId), parkId]
          : ids.filter((id) => id !== parkId)),
    );

  return useMutation<void, Error, Toggle, void>({
    mutationKey: TOGGLE_KEY,
    // Writes run one at a time, so the server ends on the last tap.
    scope: { id: 'favorites' },
    mutationFn: ({ parkId, saved }) =>
      saved ? favorites.add(parkId) : favorites.remove(parkId),
    // Offline must fail at once; a paused toggle would fire later against a heart that looks settled.
    networkMode: 'always',
    onMutate: async (toggle) => {
      await queryClient.cancelQueries({ queryKey: FAVORITES_KEY });
      setSaved(toggle);
    },
    onError: (_error, { parkId, saved }) => setSaved({ parkId, saved: !saved }),
    // A refetch while another toggle is still in flight would undo its optimistic state.
    onSettled: () =>
      queryClient.isMutating({ mutationKey: TOGGLE_KEY }) === 1
        ? queryClient.invalidateQueries({ queryKey: FAVORITES_KEY })
        : undefined,
  });
};

export const useSavedParks = (enabled: boolean) => {
  const favoriteIds = useFavorites();
  const parks = useParksByIds(enabled ? (favoriteIds.data ?? []) : []);

  const retry = () =>
    favoriteIds.isError ? favoriteIds.refetch() : parks.refetch();

  if (favoriteIds.data?.length === 0)
    return {
      data: [] as Park[],
      isPending: false,
      isError: false,
      error: null,
      retry,
    };
  return {
    data: parks.data,
    isPending: favoriteIds.isPending || parks.isPending,
    isError: favoriteIds.isError || parks.isError,
    error: favoriteIds.error ?? parks.error,
    retry,
  };
};
