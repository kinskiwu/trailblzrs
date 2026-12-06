import type { Request, Response } from 'express';
import { GeocodingUnavailableError } from '../services/geocodingService.js';
import type { GeocodingService } from '../services/geocodingService.js';
import {
  type ApiError,
  badRequestError,
  errorMessage,
  sendError,
  serverError,
} from '../utils/errorResponses.js';

const MIN_QUERY_LENGTH = 3;

const toApiError = (error: unknown): ApiError => {
  if (error instanceof GeocodingUnavailableError) {
    return {
      status: 503,
      message: 'Place search is unavailable right now.',
      details: error.message,
    };
  }
  return serverError('Failed to look up places', errorMessage(error));
};

const coordinate = (value: unknown, limit: number): number | null => {
  if (typeof value !== 'string' || value.trim() === '') return null;
  const parsed = Number(value);
  return Math.abs(parsed) <= limit ? parsed : null;
};

export class GeocodeController {
  constructor(
    private geocodingService: Pick<GeocodingService, 'search' | 'reverse'>,
  ) {
    this.search = this.search.bind(this);
    this.reverse = this.reverse.bind(this);
  }

  async search(req: Request, res: Response) {
    const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (query.length < MIN_QUERY_LENGTH) {
      return sendError(
        res,
        badRequestError(`q must be at least ${MIN_QUERY_LENGTH} characters`),
      );
    }
    return this.respond(res, async () => ({
      places: await this.geocodingService.search(query),
    }));
  }

  async reverse(req: Request, res: Response) {
    const lat = coordinate(req.query.lat, 90);
    const lon = coordinate(req.query.lon, 180);
    if (lat === null || lon === null) {
      return sendError(
        res,
        badRequestError('lat (-90 to 90) and lon (-180 to 180) are required'),
      );
    }
    return this.respond(res, async () => ({
      place: await this.geocodingService.reverse(lat, lon),
    }));
  }

  private async respond(res: Response, build: () => Promise<object>) {
    try {
      res.status(200).json({ success: true, data: await build() });
    } catch (error) {
      sendError(res, toApiError(error));
    }
  }
}
