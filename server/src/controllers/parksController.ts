import type { NextFunction, Request, Response } from 'express';
import {
  ParkNotFoundError,
  type ParksService,
} from '../services/parksService.js';
import {
  errorMessage,
  notFoundError,
  serverError,
} from '../utils/errorResponses.js';

export class ParksController {
  constructor(private parksService: ParksService) {
    this.getParks = this.getParks.bind(this);
    this.getAlerts = this.getAlerts.bind(this);
  }

  /**
   * Fetches a paginated list of parks
   * @param {Request} req - Express request object
   * @param {Response} res - Express response object
   * @param {NextFunction} next - Express next function
   */
  async getParks(req: Request, res: Response, next: NextFunction) {
    try {
      // Get page, limit & state from query params, default to 1, 6 and null
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 6;
      const state = (req.query.state as string) || null;

      const result = await this.parksService.getParks(page, limit, state);

      res.locals.parks = result.parks;
      next();
    } catch (err) {
      res.locals.error = serverError(
        'Failed to fetch parks',
        errorMessage(err),
      );
      next();
    }
  }

  /**
   * Fetches current NPS alerts for a park
   */
  async getAlerts(req: Request, res: Response, next: NextFunction) {
    try {
      res.locals.alerts = await this.parksService.getAlerts(req.params.parkId);
      next();
    } catch (err) {
      res.locals.error =
        err instanceof ParkNotFoundError
          ? notFoundError('Park')
          : serverError('Failed to fetch alerts', errorMessage(err));
      next();
    }
  }
}
