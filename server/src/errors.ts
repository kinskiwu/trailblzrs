export class ValidationError extends Error {
  constructor(
    message: string,
    public readonly details: string | null = null,
  ) {
    super(message);
    this.name = 'ValidationError';
  }
}

export class NotFoundError extends Error {
  constructor(resource: string) {
    super(`${resource} not found`);
    this.name = 'NotFoundError';
  }
}

export class ForbiddenError extends Error {
  constructor(message = 'Not allowed') {
    super(message);
    this.name = 'ForbiddenError';
  }
}

export class GoneError extends Error {
  constructor(
    message: string,
    public readonly details: string | null = null,
  ) {
    super(message);
    this.name = 'GoneError';
  }
}

export class PreconditionFailedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PreconditionFailedError';
  }
}

export class UpstreamUnavailableError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'UpstreamUnavailableError';
  }
}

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
