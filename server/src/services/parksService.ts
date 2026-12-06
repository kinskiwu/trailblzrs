import axios from 'axios';
import { getEnv } from '../config/dotenvConfig.js';
import { Park } from '../models/parkSchema.js';
import { errorMessage } from '../utils/errorResponses.js';

getEnv();

const BASE_URL = 'https://developer.nps.gov/api/v1/parks';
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
  images?: { url: string }[];
  addresses?: { city?: string; stateCode?: string }[];
  activities?: { name: string }[];
  topics?: { name: string }[];
}

export class ParksService {
  constructor(
    private apiClient: Pick<typeof axios, 'get'> = axios,
    private apiKey = API_KEY,
    private parkModel: typeof Park = Park,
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
        image: park.images?.length ? park.images[0].url : '',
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
}
