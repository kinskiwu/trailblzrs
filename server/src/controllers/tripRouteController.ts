import type { Request, Response } from 'express';
import type { SessionUser } from '../auth.js';
import type { TripRouteService } from '../services/tripRouteService.js';

export class TripRouteController {
  constructor(private service: Pick<TripRouteService, 'getTripRoute'>) {
    this.getTripRoute = this.getTripRoute.bind(this);
  }

  async getTripRoute(req: Request<{ tripId: string }>, res: Response) {
    const route = await this.service.getTripRoute(
      req.params.tripId,
      (res.locals.user as SessionUser).userId,
    );
    res.set('Cache-Control', 'no-store');
    res.status(200).json({ success: true, data: { route } });
  }
}
