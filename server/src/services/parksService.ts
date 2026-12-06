import axios from 'axios';
import { getEnv } from '../config/dotenvConfig.js';
import { Park } from '../models/parkSchema.js';
import type { ParkAlert } from '../types.js';
import { errorMessage } from '../utils/errorResponses.js';

getEnv();

const BASE_URL = 'https://developer.nps.gov/api/v1/parks';
const ALERTS_URL = 'https://developer.nps.gov/api/v1/alerts';
const ALERTS_CACHE_TTL_MS = 15 * 60 * 1000;
const NPS_TIMEOUT_MS = 8000;
const npsApiKey = process.env.NPS_API_KEY;

if (!npsApiKey) {
  throw new Error(
    'API_KEY is not defined. Please set the NPS_API_KEY environment variable.',
  );
}

const API_KEY: string = npsApiKey;

interface NpsPark {
  id: string;
  parkCode: string;
  fullName: string;
  description: string;
  directionsUrl?: string;
  latitude: string;
  longitude: string;
  images?: { url: string; credit?: string; altText?: string }[];
  addresses?: { city?: string; stateCode?: string }[];
  activities?: { name: string }[];
  topics?: { name: string }[];
}

interface NpsAlert extends ParkAlert {
  parkCode: string;
}

export class ParkNotFoundError extends Error {
  constructor(parkId: string) {
    super(`Park ${parkId} not found`);
  }
}

const parkCodeOf = (park: {
  parkCode?: string | null;
  npsLink?: string | null;
}) => park.parkCode || park.npsLink?.split('/').filter(Boolean).pop();

export class ParksService {
  private alertsCache = new Map<
    string,
    { alerts: ParkAlert[]; expiresAt: number }
  >();

  constructor(
    private apiClient: Pick<typeof axios, 'get'> = axios,
    private apiKey = API_KEY,
    private parkModel: Pick<
      typeof Park,
      'findOneAndUpdate' | 'find' | 'findOne'
    > = Park,
    private now: () => number = Date.now,
  ) {}

  /**
   * Fetches parks from the NPS API with pagination
   * @param {number} page - The page number (default: 1)
   * @param {number} limit - Number of parks per page (default: 6)
   * @returns {Promise<{parks: object[]}>} - A list of formatted park objects
   * @throws {Error} - Throws an error if the API request fails
   */
  async getParks(page = 1, limit = 6, state: string | null = null) {
    try {
      // Calculate start parameter
      const start = (page - 1) * limit;

      // Build query params
      const params: Record<string, string | number> = {
        start,
        limit,
        api_key: this.apiKey,
      };

      // Add state code if provided
      if (state) {
        params.stateCode = state.toUpperCase();
      }

      // Fetch parks from NPS API
      const { data } = await this.apiClient.get<{ data?: NpsPark[] }>(
        BASE_URL,
        { params },
      );

      if (!data || !data.data) {
        throw new Error('Invalid response from NPS API');
      }

      // Transform NPS API response
      const parks = data.data.map((park) => ({
        parkId: park.id,
        parkCode: park.parkCode,
        image: park.images?.length ? park.images[0].url : '',
        imageCredit: park.images?.[0]?.credit || '',
        imageAlt: park.images?.[0]?.altText || '',
        name: park.fullName,
        city: park.addresses?.[0]?.city || '',
        state: park.addresses?.[0]?.stateCode || '',
        description: park.description,
        activities: park.activities?.map((a) => a.name) || [],
        historicalRelevance: park.topics?.map((t) => t.name) || [],
        npsLink: `https://www.nps.gov/${park.parkCode}`,
        directions: park.directionsUrl || '',
        geolocation: {
          latitude: parseFloat(park.latitude) || null,
          longitude: parseFloat(park.longitude) || null,
        },
      }));

      // Save parks to MongoDB if they are new
      for (const park of parks) {
        await this.parkModel.findOneAndUpdate({ parkId: park.parkId }, park, {
          upsert: true,
          new: true,
        });
      }

      return {
        parks,
      };
    } catch (error) {
      console.error('Failed to fetch parks:', errorMessage(error));
      throw new Error(`Failed to fetch parks: ${errorMessage(error)}`);
    }
  }

  /**
   * Fetches multiple parks by their parkIds from the database
   * @param {string[]} parkIds - Array of park IDs
   * @returns {Promise<object[]>} - List of park objects
   */
  async getParksByIds(parkIds: string[]) {
    try {
      return await this.parkModel.find({ parkId: { $in: parkIds } });
    } catch (error) {
      console.error('Error fetching parks from database:', error);
      throw new Error('Failed to fetch parks');
    }
  }

  /**
   * Fetches current NPS alerts for a stored park, cached for 15 minutes.
   * An NPS failure yields an empty list so callers still render.
   * @throws {ParkNotFoundError} when the park is not in the database
   */
  async getAlerts(parkId: string): Promise<ParkAlert[]> {
    const cached = this.alertsCache.get(parkId);
    if (cached && cached.expiresAt > this.now()) {
      return cached.alerts;
    }

    const park = await this.parkModel.findOne({ parkId });
    if (!park) {
      throw new ParkNotFoundError(parkId);
    }

    try {
      const { data } = await this.apiClient.get<{ data: NpsAlert[] }>(
        ALERTS_URL,
        {
          params: { parkCode: parkCodeOf(park) },
          headers: { 'X-Api-Key': this.apiKey },
          timeout: NPS_TIMEOUT_MS,
        },
      );
      const alerts = data.data.map(
        ({ id, title, description, category, url, lastIndexedDate }) => ({
          id,
          title,
          description,
          category,
          url,
          lastIndexedDate,
        }),
      );
      this.alertsCache.set(parkId, {
        alerts,
        expiresAt: this.now() + ALERTS_CACHE_TTL_MS,
      });
      return alerts;
    } catch (error) {
      console.warn(
        `NPS alerts unavailable for ${parkId}: ${errorMessage(error)}`,
      );
      return [];
    }
  }
}
