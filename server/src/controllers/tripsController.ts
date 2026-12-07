import type { Request, Response } from 'express';
import type { ForecastService } from '../services/forecastService.js';
import type { ParksService } from '../services/parksService.js';
import type { TripsService } from '../services/tripsService.js';
import type { TripDay, TripExtras } from '../types.js';
import {
  buildTripDetails,
  validateParkSelections,
} from '../services/tripBuilder.js';
import {
  validateTripExtras,
  validateTripListLimit,
} from '../services/requestValidation.js';
import { NotFoundError, ValidationError } from '../utils/httpErrors.js';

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
  async createTrip(req: Request, res: Response) {
    const { tripDetails, extras } = await this.tripDetailsFromBody(req);
    const { tripId } = await this.tripsService.createTrip(tripDetails, extras);
    res.status(201).json({ success: true, data: { tripId } });
  }

  /**
   * Replaces an existing trip; a route or vehicle the body omits is cleared
   */
  async updateTrip(req: Request<{ tripId: string }>, res: Response) {
    const { tripDetails, extras } = await this.tripDetailsFromBody(req);
    const updated = await this.tripsService.updateTrip(
      req.params.tripId,
      tripDetails,
      extras,
    );
    if (!updated) throw new NotFoundError('Trip');
    res.status(200).json({ success: true, data: { tripId: updated.tripId } });
  }

  private async tripDetailsFromBody(
    req: Request,
  ): Promise<{ tripDetails: TripDay[]; extras: TripExtras }> {
    // Express 5 leaves req.body undefined when the request carries no body.
    const body = (req.body ?? {}) as { parkSelections?: unknown };
    const validation = validateParkSelections(body.parkSelections);
    if (!validation.ok) throw new ValidationError(validation.message);
    const extras = validateTripExtras(body);
    if (!extras.ok) throw new ValidationError(extras.message);
    const tripDetails = await buildTripDetails(validation.selections, {
      parksService: this.parksService,
      forecastService: this.forecastService,
    });
    return { tripDetails, extras: extras.value };
  }

  /**
   * Lists trip summaries, newest first
   */
  async listTrips(req: Request, res: Response) {
    const limit = validateTripListLimit(req.query.limit);
    if (!limit.ok) throw new ValidationError(limit.message);
    const trips = await this.tripsService.listTrips(limit.value);
    res.status(200).json({ success: true, data: { trips } });
  }

  /**
   * Fetches trip details by trip ID
   */
  async getTripById(req: Request<{ tripId: string }>, res: Response) {
    const { tripId } = req.params;
    if (!tripId) throw new ValidationError('Trip ID is required');

    const trip = await this.tripsService.getTripById(tripId);
    if (!trip) throw new NotFoundError('Trip');

    res.status(200).json({ success: true, data: trip });
  }
}
