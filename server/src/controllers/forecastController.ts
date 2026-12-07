import type { NextFunction, Request, Response } from 'express';
import type { ForecastService } from '../services/forecastService.js';
import {
  badRequestError,
  errorMessage,
  serverError,
} from '../utils/errorResponses.js';

export class ForecastController {
  constructor(
    private forecastService: Pick<ForecastService, 'getForecastByParkId'>,
  ) {
    this.getForecast = this.getForecast.bind(this);
  }

  /**
   * Fetches the weather forecast for a given park and date
   * @param {Request} req - Express request object
   * @param {Response} res - Express response object
   * @param {NextFunction} next - Express next function
   */
  async getForecast(req: Request, res: Response, next: NextFunction) {
    try {
      const { parkId, visitDate } = req.query as Record<string, string>;

      if (!parkId || !visitDate) {
        res.locals.error = badRequestError(
          'Both parkId and visitDate are required',
        );
        return next();
      }

      const forecast = await this.forecastService.getForecastByParkId(
        parkId,
        visitDate,
      );

      res.locals.forecastData = forecast;
      next();
    } catch (err) {
      res.locals.error = serverError(
        'Failed to fetch forecast data',
        errorMessage(err),
      );
      next();
    }
  }
}
