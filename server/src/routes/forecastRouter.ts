import { Router } from 'express';
import type { ForecastController } from '../controllers/forecastController.js';

export const createForecastRouter = (
  forecastController: ForecastController,
) => {
  const forecastRouter = Router();

  forecastRouter.get('/', forecastController.getForecast);

  return forecastRouter;
};
