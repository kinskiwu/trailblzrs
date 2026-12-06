import type { Response } from 'express';

export interface ApiError {
  status: number;
  message: string;
  details: string | null;
}

export const errorMessage = (err: unknown): string =>
  err instanceof Error ? err.message : String(err);

/**
 * Error response for 400 Bad Request
 * @param {string} message - Error message
 * @param {any} details - Additional error details
 * @returns {Object} Error object
 */
export const badRequestError = (
  message = 'Bad request',
  details: string | null = null,
): ApiError => ({
  status: 400,
  message,
  details,
});

/**
 * Eror response for 404 Not Found
 * @param {string} resource - The resource that wasn't found
 * @returns {Object} Error object
 */
export const notFoundError = (resource = 'Resource'): ApiError => ({
  status: 404,
  message: `${resource} not found`,
  details: null,
});

/**
 * Error response for 500 Server Error
 * @param {string} message - Error message
 * @param {any} details - Additional error details
 * @returns {Object} Error object
 */
export const serverError = (
  message = 'Internal server error',
  details: string | null = null,
): ApiError => ({
  status: 500,
  message,
  details,
});

export const sendError = (res: Response, error: ApiError) =>
  res.status(error.status).json({
    success: false,
    message: error.message,
    details: error.details,
  });
