import { Router } from 'express';
import type { ParksController } from '../controllers/parksController.js';

export const createParksRouter = (parksController: ParksController) => {
  const parksRouter = Router();

  // GET /api/parks?page=1&limit=6 - Retrieve paginated list of parks
  parksRouter.get('/', parksController.getParks);

  // GET /api/parks/:parkId/alerts - Retrieve current NPS alerts for a park
  parksRouter.get('/:parkId/alerts', parksController.getAlerts);

  return parksRouter;
};
