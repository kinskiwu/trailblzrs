import type { NextFunction, Request, Response } from 'express';
import type { ForecastService } from '../services/forecastService.js';
import type { ParksService } from '../services/parksService.js';
import type { TripsService } from '../services/tripsService.js';
import type { TripDay, TripExtras } from '../types.js';
import {
  MissingParksError,
  buildTripDetails,
  validateParkSelections,
} from '../services/tripBuilder.js';
import {
  validateTripExtras,
  validateTripListLimit,
} from '../services/requestValidation.js';
import {
  type ApiError,
  badRequestError,
  errorMessage,
  notFoundError,
  serverError,
} from '../utils/errorResponses.js';

export class TripsController {
  constructor(
    private tripsService: Pick<
      TripsService,
      'createTrip' | 'updateTrip' | 'getTripById' | 'listTrips'
    >,
    private parksService: Pick<ParksService, 'getParksByIds'>,
    private forecastService: Pick<ForecastService, 'getForecastByParkId'>,
  ) {
    this.createTrip = this.createTrip.bind(this);
    this.updateTrip = this.updateTrip.bind(this);
    this.getTripById = this.getTripById.bind(this);
    this.listTrips = this.listTrips.bind(this);
  }

  /**
   * Creates a new trip
   */
  async createTrip(req: Request, res: Response, next: NextFunction) {
    const built = await this.tripDetailsFromBody(req, 'create');
    if (!built.ok) {
      res.locals.error = built.error;
      return next();
    }
    try {
      const { tripId } = await this.tripsService.createTrip(
        built.tripDetails,
        built.extras,
      );
      res.locals.tripId = tripId;
    } catch (err) {
      res.locals.error = serverError(
        'Failed to create trip',
        errorMessage(err),
      );
    }
    next();
  }

  /**
   * Replaces an existing trip; a route or vehicle the body omits is cleared
   */
  async updateTrip(req: Request, res: Response, next: NextFunction) {
    const built = await this.tripDetailsFromBody(req, 'update');
    if (!built.ok) {
      res.locals.error = built.error;
      return next();
    }
    try {
      const updated = await this.tripsService.updateTrip(
        req.params.tripId!,
        built.tripDetails,
        built.extras,
      );
      if (updated) res.locals.tripId = updated.tripId;
      else res.locals.error = notFoundError('Trip');
    } catch (err) {
      res.locals.error = serverError(
        'Failed to update trip',
        errorMessage(err),
      );
    }
    next();
  }

  private async tripDetailsFromBody(
    req: Request,
    action: 'create' | 'update',
  ): Promise<
    | { ok: true; tripDetails: TripDay[]; extras: TripExtras }
    | { ok: false; error: ApiError }
  > {
    const validation = validateParkSelections(
      (req.body as { parkSelections?: unknown }).parkSelections,
    );
    if (!validation.ok) {
      return { ok: false, error: badRequestError(validation.message) };
    }
    const extras = validateTripExtras(req.body);
    if (!extras.ok) {
      return { ok: false, error: badRequestError(extras.message) };
    }
    try {
      const tripDetails = await buildTripDetails(validation.selections, {
        parksService: this.parksService,
        forecastService: this.forecastService,
      });
      return { ok: true, tripDetails, extras: extras.value };
    } catch (err) {
      const failure = `Failed to ${action} trip`;
      if (err instanceof MissingParksError) {
        console.error(err.message);
        return {
          ok: false,
          error: serverError(
            failure,
            'Missing parks in database. Ensure all parks are fetched via GET /api/parks first.',
          ),
        };
      }
      return { ok: false, error: serverError(failure, errorMessage(err)) };
    }
  }

  /**
   * Lists trip summaries, newest first
   */
  async listTrips(req: Request, res: Response, next: NextFunction) {
    const limit = validateTripListLimit(req.query.limit);
    if (!limit.ok) {
      res.locals.error = badRequestError(limit.message);
      return next();
    }
    try {
      res.locals.trips = await this.tripsService.listTrips(limit.value);
    } catch (err) {
      res.locals.error = serverError('Failed to list trips', errorMessage(err));
    }
    next();
  }

  /**
   * Fetches trip details by trip ID
   */
  async getTripById(req: Request, res: Response, next: NextFunction) {
    try {
      const { tripId } = req.params;

      if (!tripId) {
        res.locals.error = badRequestError('Trip ID is required');
        return next();
      }

      const trip = await this.tripsService.getTripById(tripId);

      if (!trip) {
        res.locals.error = notFoundError('Trip');
        return next();
      }

      res.locals.trip = trip;
      next();
    } catch (err) {
      res.locals.error = serverError('Failed to fetch trip', errorMessage(err));
      next();
    }
  }
}
