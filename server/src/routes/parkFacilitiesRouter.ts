import { Router } from 'express';
import type { ParkFacilitiesController } from '../controllers/parkFacilitiesController.js';

export const createParkFacilitiesRouter = (
  controller: ParkFacilitiesController,
) => {
  const router = Router({ mergeParams: true });

  router.get('/', controller.getFacilities);

  return router;
};
