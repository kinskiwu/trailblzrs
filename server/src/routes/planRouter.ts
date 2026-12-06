import { Router } from 'express';
import { GeocodeController } from '../controllers/geocodeController.js';
import { PlanController } from '../controllers/planController.js';
import { GeocodingService } from '../services/geocodingService.js';
import { ParksService } from '../services/parksService.js';
import { RoutingService } from '../services/routingService.js';

export const createPlanRouter = (
  planController: PlanController,
  geocodeController: GeocodeController,
) => {
  const router = Router();

  router.post('/plan', planController.plan);
  router.get('/geocode', geocodeController.search);
  router.get('/geocode/reverse', geocodeController.reverse);

  return router;
};

export default createPlanRouter(
  new PlanController({
    routingService: new RoutingService(),
    parksService: new ParksService(),
  }),
  new GeocodeController(new GeocodingService()),
);
