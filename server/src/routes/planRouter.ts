import { Router } from 'express';
import type { GeocodeController } from '../controllers/geocodeController.js';
import type { PlanController } from '../controllers/planController.js';

export const createPlanRouter = (
  planController: PlanController,
  geocodeController: GeocodeController,
) => {
  const router = Router();

  router.post('/plan', planController.plan);
  router.get('/geocode', geocodeController.search);
  router.get('/geocode/place', geocodeController.resolve);
  router.get('/geocode/reverse', geocodeController.reverse);

  return router;
};
