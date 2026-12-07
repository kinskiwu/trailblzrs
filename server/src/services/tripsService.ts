import type { Trip, TripDetails } from '../models/tripSchema.js';
import type { TripDay, TripExtras, TripSummary } from '../types.js';
import { errorMessage } from '../utils/errorResponses.js';
import { v4 as uuidv4 } from 'uuid';

const EXTRA_KEYS = ['route', 'vehicle'] as const;

const SUMMARY_FIELDS =
  'tripId tripDetails.date tripDetails.parkDetails.parkId updatedAt';

interface TripSummaryRow {
  tripId: string;
  updatedAt: Date;
  tripDetails: { date: string; parkDetails: unknown[] }[];
}

const summarizeTrip = ({
  tripId,
  updatedAt,
  tripDetails,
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
  };
};

const unsetOmittedExtras = (extras: TripExtras) => {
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
   * Creates a new trip with trip details
   * @param {Array} tripDetails - Array of trip details (each with date, park, and forecast)
   * @param {Object} [extras] - Optional route and vehicle settings
   * @param {string} [tripId=uuidv4()] - Optional trip ID
   * @returns {Object} Created trip
   */
  async createTrip(
    tripDetails: TripDetails,
    extras: TripExtras = {},
    tripId = uuidv4(),
  ) {
    try {
      const trip = await this.tripModel.findOneAndUpdate(
        { tripId },
        { tripId, tripDetails, ...extras },
        { new: true, upsert: true },
      );
      return { tripId: trip.tripId };
    } catch (err) {
      console.error('Failed to create trip:', err);
      throw new Error(`Failed to create trip: ${errorMessage(err)}`);
    }
  }

  /**
   * Replaces an existing trip; a route or vehicle that is not given is cleared
   * @returns The trip ID, or null when no trip has that ID
   */
  async updateTrip(
    tripId: string,
    tripDetails: TripDay[],
    extras: TripExtras = {},
  ) {
    try {
      const trip = await this.tripModel.findOneAndUpdate(
        { tripId },
        { $set: { tripDetails, ...extras }, ...unsetOmittedExtras(extras) },
        { new: true },
      );
      return trip ? { tripId: trip.tripId } : null;
    } catch (err) {
      console.error('Failed to update trip:', err);
      throw new Error(`Failed to update trip: ${errorMessage(err)}`);
    }
  }

  /**
   * Lists trip summaries, most recently updated first
   */
  async listTrips(limit: number): Promise<TripSummary[]> {
    try {
      const rows = await this.tripModel
        .find({}, SUMMARY_FIELDS)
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
   * Retrieves a trip by its ID
   */
  async getTripById(tripId: string) {
    try {
      const trip = await this.tripModel.findOne(
        { tripId },
        'tripId tripDetails route vehicle createdAt updatedAt',
      );
      return trip;
    } catch (err) {
      console.error('Failed to fetch trip:', err);
      throw new Error('Failed to fetch trip');
    }
  }
}
