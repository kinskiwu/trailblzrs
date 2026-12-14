import { Router } from 'express';
import type { TripRouteController } from '../controllers/tripRouteController.js';
import type { TripsController } from '../controllers/tripsController.js';
import type { createRateLimits } from '../middleware/rateLimits.js';

export const createTripsRouter = (
  tripsController: TripsController,
  tripRouteController: TripRouteController,
  limits: Pick<ReturnType<typeof createRateLimits>, 'tripWrites' | 'tripRoute'>,
) => {
  const tripsRouter = Router();

  tripsRouter.get('/', tripsController.listTrips);

  tripsRouter.post('/', limits.tripWrites, tripsController.createTrip);

  tripsRouter.put('/:tripId', limits.tripWrites, tripsController.updateTrip);

  tripsRouter.patch('/:tripId', limits.tripWrites, tripsController.renameTrip);

  tripsRouter.delete('/:tripId', limits.tripWrites, tripsController.deleteTrip);

  tripsRouter.post(
    '/:tripId/restore',
    limits.tripWrites,
    tripsController.restoreTrip,
  );

  tripsRouter.get('/:tripId', tripsController.getTripById);

  tripsRouter.get(
    '/:tripId/route',
    limits.tripRoute,
    tripRouteController.getTripRoute,
  );

  return tripsRouter;
};
