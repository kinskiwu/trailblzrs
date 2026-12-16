import { isNetworkError } from './isNetworkError';
import { isServerError } from './isServerError';

export type LoadFailureKind = 'offline' | 'server' | 'unknown';

export const loadFailureKind = (
  error: unknown,
  online: boolean,
): LoadFailureKind => {
  if (!online || isNetworkError(error)) return 'offline';
  return isServerError(error) ? 'server' : 'unknown';
};
