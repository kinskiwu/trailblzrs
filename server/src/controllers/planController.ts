import type { Request, Response } from 'express';
import { RoutingUnavailableError } from '../services/routingService.js';
import { validatePlanRequest } from '../services/requestValidation.js';
import {
  UnknownParksError,
  planTrip,
  type TripPlannerDeps,
} from '../services/tripPlanner.js';
import {
  type ApiError,
  badRequestError,
  errorMessage,
  sendError,
  serverError,
} from '../utils/errorResponses.js';

const toApiError = (error: unknown): ApiError => {
  if (error instanceof UnknownParksError) {
    return badRequestError(error.message);
  }
  if (error instanceof RoutingUnavailableError) {
    return {
      status: 503,
      message:
        'Route planning is unavailable right now. You can still pick dates by hand.',
      details: error.message,
    };
  }
  return serverError('Failed to plan route', errorMessage(error));
};

export class PlanController {
  constructor(private deps: TripPlannerDeps) {
    this.plan = this.plan.bind(this);
  }

  async plan(req: Request, res: Response) {
    const request = validatePlanRequest(req.body);
    if (!request.ok) {
      return sendError(res, badRequestError(request.message));
    }
    try {
      const data = await planTrip(request.value, this.deps);
      res.status(200).json({ success: true, data });
    } catch (error) {
      sendError(res, toApiError(error));
    }
  }
}
