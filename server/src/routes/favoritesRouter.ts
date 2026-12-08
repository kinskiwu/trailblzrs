import { Router } from 'express';
import type { FavoritesController } from '../controllers/favoritesController.js';

export const createFavoritesRouter = (
  favoritesController: FavoritesController,
) => {
  const favoritesRouter = Router();

  favoritesRouter.get('/', favoritesController.listFavorites);

  favoritesRouter.put('/:parkId', favoritesController.addFavorite);

  favoritesRouter.delete('/:parkId', favoritesController.removeFavorite);

  return favoritesRouter;
};
