export interface ApiError {
  status: number;
  message: string;
  details: string | null;
}

export const errorMessage = (err: unknown): string =>
  err instanceof Error ? err.message : String(err);

export const badRequestError = (
  message = 'Bad request',
  details: string | null = null,
): ApiError => ({
  status: 400,
  message,
  details,
});

export const notFoundError = (resource = 'Resource'): ApiError => ({
  status: 404,
  message: `${resource} not found`,
  details: null,
});

export const serviceUnavailableError = (details: string | null): ApiError => ({
  status: 503,
  message: 'Service unavailable',
  details,
});
