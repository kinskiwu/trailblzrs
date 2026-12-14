import { Router } from 'express';
import type { ParksController } from '../controllers/parksController.js';

export const createParksRouter = (parksController: ParksController) => {
  const parksRouter = Router();

  parksRouter.get('/', parksController.getParks);

  parksRouter.get('/pins', parksController.getPins);

  parksRouter.get('/filters', parksController.getFilterOptions);

  parksRouter.get('/:parkId/alerts', parksController.getAlerts);

  return parksRouter;
};
