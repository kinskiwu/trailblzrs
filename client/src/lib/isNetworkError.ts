// Matched by shape so callers need no axios import; an axios error with no response never reached the server.
export const isNetworkError = (error: unknown): boolean =>
  error instanceof Error &&
  'isAxiosError' in error &&
  !(error as { response?: unknown }).response;
