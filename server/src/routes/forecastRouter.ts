import { Router } from 'express';
import type { ForecastController } from '../controllers/forecastController.js';

export const createForecastRouter = (
  forecastController: ForecastController,
) => {
  const forecastRouter = Router();

  // GET /api/forecast?parkId=&visitDate= - Retrieve forecast for a park
  forecastRouter.get('/', forecastController.getForecast, (_, res) => {
    if (res.locals.error) {
      return res.status(res.locals.error.status).json({
        success: false,
        message: res.locals.error.message,
        details: res.locals.error.details,
      });
    }

    return res.status(200).json({
      success: true,
      data: res.locals.forecastData,
    });
  });

  return forecastRouter;
};
