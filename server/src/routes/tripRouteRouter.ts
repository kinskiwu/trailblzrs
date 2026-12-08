import { Router } from 'express';
import type { TripRouteController } from '../controllers/tripRouteController.js';

export const createTripRouteRouter = (
  tripRouteController: TripRouteController,
) => {
  const router = Router();

  router.get('/:tripId/route', tripRouteController.getTripRoute);

  return router;
};
