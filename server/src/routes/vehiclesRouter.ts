import { Router } from 'express';
import type { VehiclesController } from '../controllers/vehiclesController.js';

export const createVehiclesRouter = (controller: VehiclesController) => {
  const router = Router();

  router.get('/vehicles/years', controller.getYears);
  router.get('/vehicles/makes', controller.getMakes);
  router.get('/vehicles/models', controller.getModels);
  router.get('/vehicles/options', controller.getOptions);
  router.get('/vehicles/:id', controller.getVehicle);
  router.get('/fuel-prices', controller.getFuelPrices);

  return router;
};
