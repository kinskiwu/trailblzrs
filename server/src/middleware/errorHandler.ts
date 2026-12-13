import type { ErrorRequestHandler } from 'express';
import {
  type ApiError,
  badRequestError,
  errorMessage,
  ForbiddenError,
  GoneError,
  NotFoundError,
  PreconditionFailedError,
  serviceUnavailableError,
  UpstreamUnavailableError,
  ValidationError,
} from '../errors.js';

const bodyParserType = (error: unknown): unknown =>
  typeof error === 'object' && error !== null && 'type' in error
    ? error.type
    : undefined;

interface ExposedClientError {
  status: number;
  message: string;
}

// http-errors, which body-parser throws, sets expose on errors safe to show a client.
const isExposedClientError = (error: unknown): error is ExposedClientError =>
  error instanceof Error &&
  'status' in error &&
  typeof error.status === 'number' &&
  error.status >= 400 &&
  error.status < 500 &&
  'expose' in error &&
  error.expose === true;

const toApiError = (error: unknown): ApiError => {
  if (error instanceof ValidationError) {
    return badRequestError(error.message, error.details);
  }
  if (
    error instanceof SyntaxError &&
    bodyParserType(error) === 'entity.parse.failed'
  ) {
    return badRequestError('Malformed JSON body');
  }
  if (bodyParserType(error) === 'entity.too.large') {
    return { status: 413, message: 'Request body too large', details: null };
  }
  if (isExposedClientError(error)) {
    return { status: error.status, message: error.message, details: null };
  }
  if (error instanceof ForbiddenError) {
    return { status: 403, message: error.message, details: null };
  }
  if (error instanceof NotFoundError) {
    return { status: 404, message: error.message, details: null };
  }
  if (error instanceof GoneError) {
    return { status: 410, message: error.message, details: error.details };
  }
  if (error instanceof PreconditionFailedError) {
    return { status: 412, message: error.message, details: null };
  }
  if (error instanceof UpstreamUnavailableError) {
    return serviceUnavailableError(error.message);
  }
  return { status: 500, message: 'Something went wrong', details: null };
};

// An axios error's config holds API keys, so log the stack, never the object.
const describeFailure = (error: unknown): string =>
  `Unhandled error: ${error instanceof Error ? error.stack : errorMessage(error)}`;

export const errorHandler: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) return next(error);
  const apiError = toApiError(error);
  if (apiError.status === 500) console.error(describeFailure(error));
  res.status(apiError.status).json({
    success: false,
    message: apiError.message,
    details: apiError.details,
  });
};
