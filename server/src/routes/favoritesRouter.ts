import { Router } from 'express';
import type { FavoritesController } from '../controllers/favoritesController.js';

export const createFavoritesRouter = (
  favoritesController: FavoritesController,
) => {
  const favoritesRouter = Router();

  // GET /api/me/favorites - List the caller's favourite park IDs
  favoritesRouter.get('/', favoritesController.listFavorites);

  // PUT /api/me/favorites/:parkId - Add a favourite; repeating it changes nothing
  favoritesRouter.put('/:parkId', favoritesController.addFavorite);

  // DELETE /api/me/favorites/:parkId - Remove a favourite; repeating it changes nothing
  favoritesRouter.delete('/:parkId', favoritesController.removeFavorite);

  return favoritesRouter;
};
