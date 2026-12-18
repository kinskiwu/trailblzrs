import { Router } from 'express';
import type { RecentStartsController } from '../controllers/recentStartsController.js';

export const createRecentStartsRouter = (
  controller: RecentStartsController,
) => {
  const router = Router();

  router.get('/geocode/recent-starts', controller.list);

  return router;
};
