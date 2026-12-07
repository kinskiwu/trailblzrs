import type { Request, Response } from 'express';
import type { ParksService } from '../services/parksService.js';
import { ValidationError } from '../utils/httpErrors.js';

export class ParksController {
  constructor(
    private parksService: Pick<
      ParksService,
      'getParks' | 'getParksByIds' | 'getAlerts'
    >,
  ) {
    this.getParks = this.getParks.bind(this);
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

    // Get page, limit & state from query params, default to 1, 6 and null
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 6;
    const state = (req.query.state as string) || null;

    const { parks } = await this.parksService.getParks(page, limit, state);
    return res.status(200).json({ success: true, data: { parks } });
  }

  /**
   * Fetches current NPS alerts for a park
   */
  async getAlerts(req: Request<{ parkId: string }>, res: Response) {
    const alerts = await this.parksService.getAlerts(req.params.parkId);
    res.status(200).json({ success: true, data: { alerts } });
  }
}
