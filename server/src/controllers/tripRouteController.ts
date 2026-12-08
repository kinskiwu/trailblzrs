import type { Request, Response } from 'express';
import type { TripRouteService } from '../services/tripRouteService.js';

export class TripRouteController {
  constructor(private service: Pick<TripRouteService, 'getTripRoute'>) {
    this.getTripRoute = this.getTripRoute.bind(this);
  }

  async getTripRoute(req: Request<{ tripId: string }>, res: Response) {
    const route = await this.service.getTripRoute(req.params.tripId);
    res.set('Cache-Control', 'no-store');
    res.status(200).json({ success: true, data: { route } });
  }
}
