import { httpStatusOf } from './httpStatusOf';

const SERVER_ERROR_MIN = 500;

// Matched by shape, like isNetworkError, so callers need no axios import.
export const isServerError = (error: unknown): boolean => {
  const status = httpStatusOf(error);
  return (
    error instanceof Error &&
    'isAxiosError' in error &&
    status !== undefined &&
    status >= SERVER_ERROR_MIN
  );
};
