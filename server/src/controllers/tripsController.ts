import type { NextFunction, Request, Response } from 'express';
import type { ForecastService } from '../services/forecastService.js';
import type { ParksService } from '../services/parksService.js';
import type { TripsService } from '../services/tripsService.js';
import {
  MissingParksError,
  buildTripDetails,
  validateParkSelections,
} from '../services/tripBuilder.js';
import {
  badRequestError,
  errorMessage,
  notFoundError,
  serverError,
} from '../utils/errorResponses.js';

export class TripsController {
  constructor(
    private tripsService: TripsService,
    private parksService: ParksService,
    private forecastService: ForecastService,
  ) {
    this.createTrip = this.createTrip.bind(this);
    this.getTripById = this.getTripById.bind(this);
  }

  /**
   * Creates a new trip or retrieves an existing one
   * @param {Request} req - Express request object
   * @param {Response} res - Express response object
   * @param {NextFunction} next - Express next function
   */
  async createTrip(req: Request, res: Response, next: NextFunction) {
    try {
      const validation = validateParkSelections(
        (req.body as { parkSelections?: unknown }).parkSelections,
      );
      if (!validation.ok) {
        res.locals.error = badRequestError(validation.message);
        return next();
      }

      const tripDetails = await buildTripDetails(validation.selections, {
        parksService: this.parksService,
        forecastService: this.forecastService,
      });

      // Create trip
      const { tripId } = await this.tripsService.createTrip(tripDetails);
      res.locals.tripId = tripId;
      next();
    } catch (err) {
      if (err instanceof MissingParksError) {
        console.error(err.message);
        res.locals.error = serverError(
          'Failed to create trip',
          'Missing parks in database. Ensure all parks are fetched via GET /api/parks first.',
        );
        return next();
      }
      res.locals.error = serverError(
        'Failed to create trip',
        errorMessage(err),
      );
      next();
    }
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
