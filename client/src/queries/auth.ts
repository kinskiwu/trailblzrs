import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { useApi } from '../api/ApiProvider';
import type { SessionUser, Theme } from '../api/AuthApi';
import { useTripDraft } from '../contexts/TripDraftContext';
import { clearOfflineCachesQuietly } from '../lib/clearOfflineCachesQuietly';

const SESSION_KEY = ['session'];

export const clearUserData = (queryClient: QueryClient) =>
  queryClient.removeQueries({
    predicate: ({ queryKey }) => queryKey[0] !== SESSION_KEY[0],
  });

export const endSession = (queryClient: QueryClient) => {
  clearUserData(queryClient);
  queryClient.setQueryData<SessionUser | null>(SESSION_KEY, null);
};

// The session changes only through sign-in, sign-out or a 401, each of which sets it.
// An errored check has no data, so it is retried on focus and reconnect.
export const useSession = () => {
  const { auth } = useApi();
  return useQuery({
    queryKey: SESSION_KEY,
    queryFn: () => auth.getSession(),
    networkMode: 'offlineFirst',
    retry: false,
    // Every observer would otherwise re-ask an errored check on mount, and the gate would flicker to its spinner.
    retryOnMount: false,
    staleTime: Infinity,
  });
};

export const useSignIn = () => {
  const { auth } = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ email, password }: { email: string; password: string }) =>
      auth.signIn(email, password),
    // Offline must fail at once; a paused sign-in would fire later under whoever holds the phone.
    networkMode: 'always',
    // The variables hold the password.
    gcTime: 0,
    // The last user is unknown after a reload, so every sign-in starts from empty caches.
    onSuccess: async (user) => {
      clearUserData(queryClient);
      await clearOfflineCachesQuietly();
      queryClient.setQueryData(SESSION_KEY, user);
    },
  });
};

export const useSignOut = () => {
  const { auth } = useApi();
  const queryClient = useQueryClient();
  const { resetDraft } = useTripDraft();
  const navigate = useNavigate();
  return useMutation({
    mutationFn: () => auth.signOut(),
    networkMode: 'always',
    onSuccess: async () => {
      navigate('/', { replace: true });
      endSession(queryClient);
      resetDraft();
      await clearOfflineCachesQuietly();
    },
  });
};

const patchSession = (queryClient: QueryClient, patch: Partial<SessionUser>) =>
  queryClient.setQueryData<SessionUser | null>(SESSION_KEY, (user) =>
    user ? { ...user, ...patch } : user,
  );

export const useUpdateName = () => {
  const { auth } = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => auth.updateName(name),
    networkMode: 'always',
    onSuccess: (_, name) => patchSession(queryClient, { name }),
  });
};

export const useUpdateTheme = () => {
  const { auth } = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (theme: Theme) => auth.updateTheme(theme),
    networkMode: 'always',
    onMutate: (theme) => {
      const previous = queryClient.getQueryData<SessionUser | null>(
        SESSION_KEY,
      )?.theme;
      patchSession(queryClient, { theme });
      return { previous };
    },
    // A later tap has already replaced this theme, so only the failed one rolls back.
    onError: (_error, theme, context) => {
      const previous = context?.previous;
      if (!previous) return;
      queryClient.setQueryData<SessionUser | null>(SESSION_KEY, (user) =>
        user?.theme === theme ? { ...user, theme: previous } : user,
      );
    },
  });
};

export const useChangePassword = () => {
  const { auth } = useApi();
  return useMutation({
    mutationFn: ({
      currentPassword,
      newPassword,
    }: {
      currentPassword: string;
      newPassword: string;
    }) => auth.changePassword(currentPassword, newPassword),
    networkMode: 'always',
    // The variables hold both passwords.
    gcTime: 0,
  });
};
