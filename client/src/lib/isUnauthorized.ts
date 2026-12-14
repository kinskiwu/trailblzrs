import { httpStatusOf } from './httpStatusOf';

const UNAUTHORIZED = 401;

// Matched by shape, like isNetworkError, so callers need no axios import.
export const isUnauthorized = (error: unknown): boolean =>
  error instanceof Error &&
  'isAxiosError' in error &&
  httpStatusOf(error) === UNAUTHORIZED;
