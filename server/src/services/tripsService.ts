import { Trip } from '../models/tripSchema.js';
import type { TripDetails } from '../models/tripSchema.js';
import type { TripDay, TripExtras } from '../types.js';
import { errorMessage } from '../utils/errorResponses.js';
import { v4 as uuidv4 } from 'uuid';

export class TripsService {
  constructor(private tripModel: typeof Trip = Trip) {}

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
   * Replaces the details of an existing trip; a route or vehicle is replaced
   * only when given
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
        { tripDetails, ...extras },
        { new: true },
      );
      return trip ? { tripId: trip.tripId } : null;
    } catch (err) {
      console.error('Failed to update trip:', err);
      throw new Error(`Failed to update trip: ${errorMessage(err)}`);
    }
  }

  /**
   * Retrieves a trip by its ID
   */
  async getTripById(tripId: string) {
    try {
      const trip = await this.tripModel.findOne(
        { tripId },
        'tripId tripDetails route vehicle',
      );
      return trip;
    } catch (err) {
      console.error('Failed to fetch trip:', err);
      throw new Error('Failed to fetch trip');
    }
  }
}
