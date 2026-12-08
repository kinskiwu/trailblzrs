// Matched by shape, like isNetworkError, so callers need no axios import.
export const isServerError = (error: unknown): boolean => {
  const status = (error as { response?: { status?: number } })?.response
    ?.status;
  return (
    error instanceof Error &&
    'isAxiosError' in error &&
    status !== undefined &&
    status >= 500
  );
};
