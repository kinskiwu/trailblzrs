import type { Request, Response } from 'express';
import type { GeocodingService } from '../services/geocodingService.js';
import { ValidationError } from '../utils/httpErrors.js';

const MIN_QUERY_LENGTH = 3;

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
      throw new ValidationError(
        `q must be at least ${MIN_QUERY_LENGTH} characters`,
      );
    }
    const places = await this.geocodingService.search(query);
    res.status(200).json({ success: true, data: { places } });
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
