import { Router } from 'express';
import type { TripRouteController } from '../controllers/tripRouteController.js';

export const createTripRouteRouter = (
  tripRouteController: TripRouteController,
) => {
  const router = Router();

  // GET /api/trips/:tripId/route - Rebuild a saved trip's live route
  router.get('/:tripId/route', tripRouteController.getTripRoute);

  return router;
};
