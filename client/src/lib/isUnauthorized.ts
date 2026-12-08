// Matched by shape, like isNetworkError, so callers need no axios import.
export const isUnauthorized = (error: unknown): boolean =>
  error instanceof Error &&
  'isAxiosError' in error &&
  (error as { response?: { status?: number } }).response?.status === 401;
