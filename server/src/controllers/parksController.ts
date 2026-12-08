import type { Request, Response } from 'express';
import type { ParksService } from '../services/parksService.js';
import { ValidationError } from '../utils/httpErrors.js';

const DEFAULT_PAGE_SIZE = 6;
const MAX_PAGE_SIZE = 24;

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(Number.isNaN(value) ? DEFAULT_PAGE_SIZE : value, min), max);

const optionalText = (query: Request['query'], name: 'state' | 'q') => {
  const value = query[name];
  if (value === undefined) {
    return undefined;
  }
  if (typeof value !== 'string') {
    throw new ValidationError(`${name} must be a single value`);
  }
  return value.trim() || undefined;
};

const parkFilters = (query: Request['query']) => ({
  state: optionalText(query, 'state'),
  q: optionalText(query, 'q'),
});

export class ParksController {
  constructor(
    private parksService: Pick<
      ParksService,
      'getParks' | 'getParksByIds' | 'getPins' | 'getAlerts'
    >,
  ) {
    this.getParks = this.getParks.bind(this);
    this.getPins = this.getPins.bind(this);
    this.getAlerts = this.getAlerts.bind(this);
  }

  /**
   * Fetches a paginated list of parks, or the stored parks for `?ids=a,b`
   */
  async getParks(req: Request, res: Response) {
    if (req.query.ids !== undefined) {
      const parkIds = (typeof req.query.ids === 'string' ? req.query.ids : '')
        .split(',')
        .map((id) => id.trim())
        .filter(Boolean);
      if (parkIds.length === 0) {
        throw new ValidationError('ids needs at least one park id');
      }
      const parks = await this.parksService.getParksByIds(parkIds);
      return res.status(200).json({ success: true, data: { parks } });
    }

    const { parks, total } = await this.parksService.getParks({
      page: Math.max(parseInt(String(req.query.page)) || 1, 1),
      limit: clamp(parseInt(String(req.query.limit)), 1, MAX_PAGE_SIZE),
      ...parkFilters(req.query),
    });
    return res.status(200).json({ success: true, data: { parks, total } });
  }

  /**
   * Fetches a pin for every park matching `state` and `q`
   */
  async getPins(req: Request, res: Response) {
    const pins = await this.parksService.getPins(parkFilters(req.query));
    return res.status(200).json({ success: true, data: { pins } });
  }

  /**
   * Fetches current NPS alerts for a park
   */
  async getAlerts(req: Request<{ parkId: string }>, res: Response) {
    const alerts = await this.parksService.getAlerts(req.params.parkId);
    res.status(200).json({ success: true, data: { alerts } });
  }
}
