import { Router } from 'express';
import type { ForecastController } from '../controllers/forecastController.js';

export const createForecastRouter = (
  forecastController: ForecastController,
) => {
  const forecastRouter = Router();

  // GET /api/forecast?parkId=&visitDate= - Retrieve forecast for a park
  forecastRouter.get('/', forecastController.getForecast);

  return forecastRouter;
};
