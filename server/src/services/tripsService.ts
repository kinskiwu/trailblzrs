import type { SessionUser } from '../auth.js';
import type { Trip, TripDetails } from '../models/tripSchema.js';
import type {
  Trip as StoredTrip,
  TripDay,
  TripLabels,
  TripSaveExtras,
  TripSummary,
  TripView,
} from '../types.js';
import { errorMessage } from '../utils/errorResponses.js';
import { ForbiddenError, NotFoundError } from '../utils/httpErrors.js';
import { v4 as uuidv4 } from 'uuid';

const EXTRA_KEYS = ['route', 'vehicle', 'name', 'coverImage'] as const;

const SUMMARY_FIELDS =
  'tripId tripDetails.date tripDetails.parkDetails.parkId updatedAt name coverImage';

const VIEW_FIELDS =
  'tripId tripDetails route vehicle name coverImage ownerId ownerName createdAt updatedAt';

interface TripSummaryRow extends TripLabels {
  tripId: string;
  updatedAt: Date;
  tripDetails: { date: string; parkDetails: unknown[] }[];
}

interface TripRow extends StoredTrip, TripLabels {
  ownerId?: string;
  ownerName?: string;
}

const summarizeTrip = ({
  tripId,
  updatedAt,
  tripDetails,
  name,
  coverImage,
}: TripSummaryRow): TripSummary => {
  const dates = tripDetails.map(({ date }) => date).sort();
  return {
    tripId,
    startDate: dates[0] ?? '',
    endDate: dates.at(-1) ?? '',
    parkCount: tripDetails.reduce(
      (count, day) => count + day.parkDetails.length,
      0,
    ),
    updatedAt: updatedAt.toISOString(),
    name,
    coverImage,
  };
};

const unsetOmittedExtras = (extras: TripSaveExtras) => {
  const omitted = EXTRA_KEYS.filter((key) => extras[key] === undefined);
  return omitted.length
    ? { $unset: Object.fromEntries(omitted.map((key) => [key, ''])) }
    : {};
};

export class TripsService {
  constructor(
    private tripModel: Pick<
      typeof Trip,
      'findOneAndUpdate' | 'find' | 'findOne'
    >,
  ) {}

  /**
   * Creates a new trip owned by the signed-in user
   * @param {Object} owner - The user who saves the trip
   * @param {Array} tripDetails - Array of trip details (each with date, park, and forecast)
   * @param {Object} [extras] - Optional route, vehicle, name and cover image
   * @param {string} [tripId=uuidv4()] - Optional trip ID
   * @returns {Object} Created trip
   */
  async createTrip(
    owner: SessionUser,
    tripDetails: TripDetails,
    extras: TripSaveExtras = {},
    tripId = uuidv4(),
  ) {
    try {
      const trip = await this.tripModel.findOneAndUpdate(
        { tripId },
        {
          tripId,
          tripDetails,
          ownerId: owner.userId,
          ownerName: owner.name,
          ...extras,
        },
        { new: true, upsert: true },
      );
      return { tripId: trip.tripId };
    } catch (err) {
      console.error('Failed to create trip:', err);
      throw new Error(`Failed to create trip: ${errorMessage(err)}`);
    }
  }

  /**
   * Replaces a trip the user owns; an optional field that is not given is cleared
   * @throws {NotFoundError} when no trip has that ID
   * @throws {ForbiddenError} when the user does not own the trip
   */
  async updateTrip(
    owner: SessionUser,
    tripId: string,
    tripDetails: TripDay[],
    extras: TripSaveExtras = {},
  ) {
    const updated = await this.replaceOwnedTrip(
      owner,
      tripId,
      tripDetails,
      extras,
    );
    if (updated) return updated;
    throw await this.whyUpdateRefused(tripId);
  }

  private async replaceOwnedTrip(
    owner: SessionUser,
    tripId: string,
    tripDetails: TripDay[],
    extras: TripSaveExtras,
  ) {
    try {
      const trip = await this.tripModel.findOneAndUpdate(
        { tripId, ownerId: owner.userId },
        {
          $set: { tripDetails, ownerName: owner.name, ...extras },
          ...unsetOmittedExtras(extras),
        },
        { new: true },
      );
      return trip ? { tripId: trip.tripId } : null;
    } catch (err) {
      console.error('Failed to update trip:', err);
      throw new Error(`Failed to update trip: ${errorMessage(err)}`);
    }
  }

  private async whyUpdateRefused(tripId: string) {
    try {
      const existing = await this.tripModel.findOne({ tripId }, 'ownerId');
      return existing ? new ForbiddenError() : new NotFoundError('Trip');
    } catch (err) {
      console.error('Failed to update trip:', err);
      throw new Error(`Failed to update trip: ${errorMessage(err)}`);
    }
  }

  /**
   * Lists the owner's trip summaries, most recently updated first
   */
  async listTrips(ownerId: string, limit: number): Promise<TripSummary[]> {
    try {
      const rows = await this.tripModel
        .find({ ownerId }, SUMMARY_FIELDS)
        .sort({ updatedAt: -1 })
        .limit(limit)
        .lean();
      return (rows as unknown as TripSummaryRow[]).map(summarizeTrip);
    } catch (err) {
      console.error('Failed to list trips:', err);
      throw new Error(`Failed to list trips: ${errorMessage(err)}`);
    }
  }

  /**
   * Retrieves a trip for any signed-in viewer, marking whether they own it
   */
  async getTripById(
    tripId: string,
    viewerId: string,
  ): Promise<TripView | null> {
    try {
      const found = await this.tripModel.findOne({ tripId }, VIEW_FIELDS);
      if (!found) return null;
      const trip = found as unknown as TripRow;
      return {
        tripId: trip.tripId,
        tripDetails: trip.tripDetails,
        route: trip.route,
        vehicle: trip.vehicle,
        name: trip.name,
        coverImage: trip.coverImage,
        ownerName: trip.ownerName,
        isOwner: trip.ownerId === viewerId,
        createdAt: trip.createdAt,
        updatedAt: trip.updatedAt,
      };
    } catch (err) {
      console.error('Failed to fetch trip:', err);
      throw new Error('Failed to fetch trip');
    }
  }
}
