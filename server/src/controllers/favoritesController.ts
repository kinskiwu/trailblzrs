import type { Request, Response } from 'express';
import type { SessionUser } from '../auth.js';
import type { FavoritesService } from '../services/favoritesService.js';
import { ValidationError } from '../utils/httpErrors.js';

const MAX_PARK_ID_LENGTH = 64;

const parkIdFrom = (req: Request<{ parkId: string }>): string => {
  const { parkId } = req.params;
  if (parkId.length > MAX_PARK_ID_LENGTH) {
    throw new ValidationError(
      `Park ID must be ${MAX_PARK_ID_LENGTH} characters or fewer`,
    );
  }
  return parkId;
};

const userIdFrom = (res: Response): string =>
  (res.locals.user as SessionUser).userId;

export class FavoritesController {
  constructor(
    private favoritesService: Pick<FavoritesService, 'list' | 'add' | 'remove'>,
  ) {
    this.listFavorites = this.listFavorites.bind(this);
    this.addFavorite = this.addFavorite.bind(this);
    this.removeFavorite = this.removeFavorite.bind(this);
  }

  async listFavorites(_: Request, res: Response) {
    const parkIds = await this.favoritesService.list(userIdFrom(res));
    res.status(200).json({ success: true, data: parkIds });
  }

  async addFavorite(req: Request<{ parkId: string }>, res: Response) {
    await this.favoritesService.add(userIdFrom(res), parkIdFrom(req));
    res.status(204).end();
  }

  async removeFavorite(req: Request<{ parkId: string }>, res: Response) {
    await this.favoritesService.remove(userIdFrom(res), parkIdFrom(req));
    res.status(204).end();
  }
}
