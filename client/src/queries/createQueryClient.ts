import {
  MutationCache,
  QueryCache,
  QueryClient,
  type DefaultOptions,
} from '@tanstack/react-query';
import { isUnauthorized } from '../lib/isUnauthorized';
import { endSession } from './auth';

export const createQueryClient = (defaultOptions?: DefaultOptions) => {
  const endSessionOnUnauthorized = (error: unknown) => {
    if (isUnauthorized(error)) endSession(queryClient);
  };
  const queryClient = new QueryClient({
    queryCache: new QueryCache({ onError: endSessionOnUnauthorized }),
    mutationCache: new MutationCache({ onError: endSessionOnUnauthorized }),
    defaultOptions,
  });
  return queryClient;
};
