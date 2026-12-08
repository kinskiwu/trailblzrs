import { Router } from 'express';
import type { TripsController } from '../controllers/tripsController.js';

export const createTripsRouter = (tripsController: TripsController) => {
  const tripsRouter = Router();

  tripsRouter.get('/', tripsController.listTrips);

  tripsRouter.post('/', tripsController.createTrip);

  tripsRouter.put('/:tripId', tripsController.updateTrip);

  tripsRouter.get('/:tripId', tripsController.getTripById);

  return tripsRouter;
};
