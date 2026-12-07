import { Router } from 'express';
import type { TripsController } from '../controllers/tripsController.js';

export const createTripsRouter = (tripsController: TripsController) => {
  const tripsRouter = Router();

  // GET /api/trips - List trip summaries, newest first
  tripsRouter.get('/', tripsController.listTrips);

  // POST /api/trips - Create a new trip
  tripsRouter.post('/', tripsController.createTrip);

  // PUT /api/trips/:tripId - Replace the park selections of an existing trip
  tripsRouter.put('/:tripId', tripsController.updateTrip);

  // GET /api/trips/:tripId - Retrieve a specific trip by ID
  tripsRouter.get('/:tripId', tripsController.getTripById);

  return tripsRouter;
};
