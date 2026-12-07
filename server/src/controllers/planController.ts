import type { Request, Response } from 'express';
import { validatePlanRequest } from '../services/requestValidation.js';
import { planTrip, type TripPlannerDeps } from '../services/tripPlanner.js';
import { ValidationError } from '../utils/httpErrors.js';

export class PlanController {
  constructor(private deps: TripPlannerDeps) {
    this.plan = this.plan.bind(this);
  }

  async plan(req: Request, res: Response) {
    const request = validatePlanRequest(req.body);
    if (!request.ok) throw new ValidationError(request.message);
    const data = await planTrip(request.value, this.deps);
    res.status(200).json({ success: true, data });
  }
}
