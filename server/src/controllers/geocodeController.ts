import type { Request, Response } from 'express';
import { validate, version } from 'uuid';
import type { GeocodingService } from '../services/geocodingService.js';
import { ValidationError } from '../utils/httpErrors.js';

const MIN_QUERY_LENGTH = 3;
const SESSION_TOKEN_MESSAGE = 'sessionToken must be a UUID v4';

const coordinate = (value: unknown, limit: number): number | null => {
  if (typeof value !== 'string' || value.trim() === '') return null;
  const parsed = Number(value);
  return Math.abs(parsed) <= limit ? parsed : null;
};

const isSessionToken = (value: unknown): value is string =>
  typeof value === 'string' && validate(value) && version(value) === 4;

export class GeocodeController {
  constructor(
    private geocodingService: Pick<
      GeocodingService,
      'search' | 'resolve' | 'reverse'
    >,
  ) {
    this.search = this.search.bind(this);
    this.resolve = this.resolve.bind(this);
    this.reverse = this.reverse.bind(this);
  }

  async search(req: Request, res: Response) {
    const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (query.length < MIN_QUERY_LENGTH) {
      throw new ValidationError(
        `q must be at least ${MIN_QUERY_LENGTH} characters`,
      );
    }
    const { sessionToken } = req.query;
    if (!isSessionToken(sessionToken)) {
      throw new ValidationError(SESSION_TOKEN_MESSAGE);
    }
    const suggestions = await this.geocodingService.search(query, sessionToken);
    res.status(200).json({ success: true, data: { suggestions } });
  }

  async resolve(req: Request, res: Response) {
    const placeId =
      typeof req.query.placeId === 'string' ? req.query.placeId.trim() : '';
    if (!placeId) throw new ValidationError('placeId is required');
    const { sessionToken } = req.query;
    if (sessionToken !== undefined && !isSessionToken(sessionToken)) {
      throw new ValidationError(SESSION_TOKEN_MESSAGE);
    }
    const place = await this.geocodingService.resolve(placeId, sessionToken);
    res.status(200).json({ success: true, data: { place } });
  }

  async reverse(req: Request, res: Response) {
    const lat = coordinate(req.query.lat, 90);
    const lon = coordinate(req.query.lon, 180);
    if (lat === null || lon === null) {
      throw new ValidationError(
        'lat (-90 to 90) and lon (-180 to 180) are required',
      );
    }
    const place = await this.geocodingService.reverse(lat, lon);
    res.status(200).json({ success: true, data: { place } });
  }
}
