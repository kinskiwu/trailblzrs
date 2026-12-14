import type { Request, Response } from 'express';
import type { ParkFacilitiesService } from '../services/parkFacilitiesService.js';

export class ParkFacilitiesController {
  constructor(
    private parkFacilitiesService: Pick<ParkFacilitiesService, 'getFacilities'>,
  ) {
    this.getFacilities = this.getFacilities.bind(this);
  }

  async getFacilities(req: Request<{ parkId: string }>, res: Response) {
    const data = await this.parkFacilitiesService.getFacilities(
      req.params.parkId,
    );
    res.status(200).json({ success: true, data });
  }
}
