import type { Request, Response } from 'express';
import type { SessionUser } from '../auth.js';
import type { FavoritesService } from '../services/favoritesService.js';
import type { ParksService } from '../services/parksService.js';
import { validateParkId } from '../services/requestValidation.js';
import { NotFoundError, ValidationError } from '../utils/httpErrors.js';

const parkIdFrom = (req: Request<{ parkId: string }>): string => {
  const parkId = validateParkId(req.params.parkId);
  if (!parkId.ok) throw new ValidationError(parkId.message);
  return parkId.value;
};

const userIdFrom = (res: Response): string =>
  (res.locals.user as SessionUser).userId;

export class FavoritesController {
  constructor(
    private favoritesService: Pick<FavoritesService, 'list' | 'add' | 'remove'>,
    private parksService: Pick<ParksService, 'getParksByIds'>,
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
    const parkId = parkIdFrom(req);
    const [park] = await this.parksService.getParksByIds([parkId]);
    if (!park) throw new NotFoundError('Park');
    await this.favoritesService.add(userIdFrom(res), parkId);
    res.status(204).end();
  }

  async removeFavorite(req: Request<{ parkId: string }>, res: Response) {
    await this.favoritesService.remove(userIdFrom(res), parkIdFrom(req));
    res.status(204).end();
  }
}
