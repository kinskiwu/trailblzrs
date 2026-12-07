import type { Request, Response } from 'express';
import type { ForecastService } from '../services/forecastService.js';
import { ValidationError } from '../utils/httpErrors.js';

export class ForecastController {
  constructor(
    private forecastService: Pick<ForecastService, 'getForecastByParkId'>,
  ) {
    this.getForecast = this.getForecast.bind(this);
  }

  /**
   * Fetches the weather forecast for a given park and date
   */
  async getForecast(req: Request, res: Response) {
    const { parkId, visitDate } = req.query as Record<string, string>;

    if (!parkId || !visitDate) {
      throw new ValidationError('Both parkId and visitDate are required');
    }

    const forecast = await this.forecastService.getForecastByParkId(
      parkId,
      visitDate,
    );
    res.status(200).json({ success: true, data: forecast });
  }
}
