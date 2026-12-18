import type { Request, Response } from 'express';
import type { ParksService } from '../services/parksService.js';
import {
  validateNearPoint,
  validateParkSort,
} from '../services/requestValidation.js';
import { ValidationError } from '../errors.js';
import { validateParkFilters } from '../validation/parks.js';

const DEFAULT_PAGE_SIZE = 6;
const MAX_PAGE_SIZE = 24;

const pageSize = (requested: number) =>
  Number.isNaN(requested)
    ? DEFAULT_PAGE_SIZE
    : Math.min(Math.max(requested, 1), MAX_PAGE_SIZE);

export class ParksController {
  constructor(
    private parksService: Pick<
      ParksService,
      | 'getParks'
      | 'getParksByIds'
      | 'getPins'
      | 'getFilterOptions'
      | 'getAlerts'
    >,
  ) {
    this.getParks = this.getParks.bind(this);
    this.getPins = this.getPins.bind(this);
    this.getFilterOptions = this.getFilterOptions.bind(this);
    this.getAlerts = this.getAlerts.bind(this);
  }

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

    const sort = validateParkSort(req.query.sort);
    if (!sort.ok) throw new ValidationError(sort.message);
    // The URL carries the visitor's rounded location, so the browser must not cache it.
    if (sort.value === 'nearest') res.set('Cache-Control', 'no-store');
    const near =
      sort.value === 'nearest'
        ? validateNearPoint(req.query.lat, req.query.lon)
        : undefined;
    if (near && !near.ok) throw new ValidationError(near.message);
    const { parks, total } = await this.parksService.getParks(
      validateParkFilters(req.query),
      {
        page: Math.max(parseInt(String(req.query.page)) || 1, 1),
        limit: pageSize(parseInt(String(req.query.limit))),
        sort: sort.value,
        near: near?.value,
      },
    );
    return res.status(200).json({ success: true, data: { parks, total } });
  }

  async getPins(req: Request, res: Response) {
    const pins = await this.parksService.getPins(
      validateParkFilters(req.query),
    );
    return res.status(200).json({ success: true, data: { pins } });
  }

  async getFilterOptions(req: Request, res: Response) {
    const data = await this.parksService.getFilterOptions(
      validateParkFilters(req.query),
    );
    return res.status(200).json({ success: true, data });
  }

  async getAlerts(req: Request<{ parkId: string }>, res: Response) {
    const alerts = await this.parksService.getAlerts(req.params.parkId);
    res.status(200).json({ success: true, data: { alerts } });
  }
}
