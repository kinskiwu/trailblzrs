import { Router } from 'express';
import type { RequestHandler } from 'express';
import { ParksController } from '../controllers/parksController.js';
import { ParksService } from '../services/parksService.js';

const respondWith =
  (field: 'parks' | 'alerts'): RequestHandler =>
  (_, res) => {
    if (res.locals.error) {
      return res.status(res.locals.error.status).json({
        success: false,
        message: res.locals.error.message,
        details: res.locals.error.details,
      });
    }

    return res.status(200).json({
      success: true,
      data: { [field]: res.locals[field] },
    });
  };

export const createParksRouter = (parksController: ParksController) => {
  const parksRouter = Router();

  // GET /api/parks?page=1&limit=6 - Retrieve paginated list of parks
  parksRouter.get('/', parksController.getParks, respondWith('parks'));

  // GET /api/parks/:parkId/alerts - Retrieve current NPS alerts for a park
  parksRouter.get(
    '/:parkId/alerts',
    parksController.getAlerts,
    respondWith('alerts'),
  );

  return parksRouter;
};

export default createParksRouter(new ParksController(new ParksService()));
