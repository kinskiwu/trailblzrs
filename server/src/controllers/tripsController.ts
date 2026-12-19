import type { Request, Response } from 'express';
import type { ForecastService } from '../services/forecastService.js';
import type { ParksService } from '../services/parksService.js';
import type { TripsService } from '../services/tripsService.js';
import type { SessionUser } from '../auth.js';
import type { TripDay, TripSaveExtras } from '../types.js';
import { findCoverImages, findTripPhotos } from '../services/tripCover.js';
import {
  MissingParksError,
  buildTripDetails,
} from '../services/buildTripDetails.js';
import {
  validateTripBody,
  validateTripListLimit,
  type TripBody,
} from '../services/requestValidation.js';
import {
  validateTripRename,
  validateTripReplace,
} from '../validation/trips.js';
import { NotFoundError, ValidationError } from '../errors.js';

const signedInUser = (res: Response): SessionUser => res.locals.user;

export class TripsController {
  constructor(
    private tripsService: Pick<
      TripsService,
      | 'createTrip'
      | 'updateTrip'
      | 'renameTrip'
      | 'deleteTrip'
      | 'restoreTrip'
      | 'getTripById'
      | 'listTrips'
    >,
    private parksService: Pick<ParksService, 'getParksByIds' | 'getParkImages'>,
    private forecastService: Pick<ForecastService, 'getForecastByParkId'>,
    private forecastConcurrency: number,
    private logger: Pick<Console, 'warn'>,
  ) {
    this.createTrip = this.createTrip.bind(this);
    this.updateTrip = this.updateTrip.bind(this);
    this.renameTrip = this.renameTrip.bind(this);
    this.deleteTrip = this.deleteTrip.bind(this);
    this.restoreTrip = this.restoreTrip.bind(this);
    this.getTripById = this.getTripById.bind(this);
    this.listTrips = this.listTrips.bind(this);
  }

  async createTrip(req: Request, res: Response) {
    const body = validateTripBody(req.body);
    if (!body.ok) throw new ValidationError(body.message);
    const { tripDetails, extras } = await this.tripDetailsFrom(body.value);
    const { tripId } = await this.tripsService.createTrip(
      signedInUser(res),
      tripDetails,
      extras,
    );
    res.status(201).json({ success: true, data: { tripId } });
  }

  /**
   * Replaces a trip its owner saved at the revision it carries; a route, vehicle or name the body omits is cleared
   */
  async updateTrip(req: Request<{ tripId: string }>, res: Response) {
    const body = validateTripReplace(req.body);
    if (!body.ok) throw new ValidationError(body.message);
    const { tripDetails, extras } = await this.tripDetailsFrom(body.value.trip);
    const saved = await this.tripsService.updateTrip(
      signedInUser(res),
      req.params.tripId,
      body.value.revision,
      tripDetails,
      extras,
    );
    res.status(200).json({ success: true, data: saved });
  }

  async renameTrip(req: Request<{ tripId: string }>, res: Response) {
    const body = validateTripRename(req.body);
    if (!body.ok) throw new ValidationError(body.message);
    const renamed = await this.tripsService.renameTrip(
      signedInUser(res),
      req.params.tripId,
      body.value.revision,
      body.value.name,
    );
    res.status(200).json({ success: true, data: renamed });
  }

  async deleteTrip(req: Request<{ tripId: string }>, res: Response) {
    await this.tripsService.deleteTrip(signedInUser(res), req.params.tripId);
    res.status(204).end();
  }

  async restoreTrip(req: Request<{ tripId: string }>, res: Response) {
    const { tripId } = req.params;
    await this.tripsService.restoreTrip(signedInUser(res), tripId);
    res.status(200).json({ success: true, data: { tripId } });
  }

  private async tripDetailsFrom(
    body: TripBody,
  ): Promise<{ tripDetails: TripDay[]; extras: TripSaveExtras }> {
    const { parkSelections, ...bodyExtras } = body;
    try {
      const tripDetails = await buildTripDetails(parkSelections, {
        parksService: this.parksService,
        forecastService: this.forecastService,
        forecastConcurrency: this.forecastConcurrency,
        logger: this.logger,
      });
      const [coverImage] = await findCoverImages(this.parksService, [
        tripDetails,
      ]);
      return { tripDetails, extras: { ...bodyExtras, coverImage } };
    } catch (error) {
      if (!(error instanceof MissingParksError)) throw error;
      throw new ValidationError('Unknown park IDs', error.missingIds.join(','));
    }
  }

  async listTrips(req: Request, res: Response) {
    const limit = validateTripListLimit(req.query.limit);
    if (!limit.ok) throw new ValidationError(limit.message);
    const summaries = await this.tripsService.listTrips(
      signedInUser(res).userId,
      limit.value,
    );
    const photos = await findTripPhotos(this.parksService, summaries);
    const trips = summaries.map((summary, index) => ({
      ...summary,
      ...photos[index],
    }));
    res.status(200).json({ success: true, data: { trips } });
  }

  async getTripById(req: Request<{ tripId: string }>, res: Response) {
    const { tripId } = req.params;
    if (!tripId) throw new ValidationError('Trip ID is required');

    const trip = await this.tripsService.getTripById(
      tripId,
      signedInUser(res).userId,
    );
    if (!trip) throw new NotFoundError('Trip');

    res.status(200).json({ success: true, data: trip });
  }
}
