import type axios from 'axios';
import type { Park } from '../models/parkSchema.js';
import { UpstreamUnavailableError } from '../utils/httpErrors.js';

const NPS_PARKS_URL = 'https://developer.nps.gov/api/v1/parks';
const NPS_PARKS_LIMIT = 1000;
export const UPSTREAM_TIMEOUT_MS = 8000;
const STALE_AFTER_MS = 24 * 60 * 60 * 1000;

const INCOMPLETE_ROW = {
  $or: [
    { states: { $exists: false } },
    { 'geolocation.latitude': null },
    { 'geolocation.longitude': null },
  ],
};

interface NpsPark {
  id: string;
  parkCode: string;
  fullName: string;
  description: string;
  directionsUrl?: string;
  latitude: string;
  longitude: string;
  states?: string;
  images?: { url: string; credit?: string; altText?: string }[];
  addresses?: { city?: string; stateCode?: string }[];
  activities?: { name: string }[];
  topics?: { name: string }[];
}

const toStoredPark = (park: NpsPark) => ({
  parkId: park.id,
  parkCode: park.parkCode,
  image: park.images?.[0]?.url || '',
  imageCredit: park.images?.[0]?.credit || '',
  imageAlt: park.images?.[0]?.altText || '',
  name: park.fullName,
  city: park.addresses?.[0]?.city || '',
  state: park.addresses?.[0]?.stateCode || '',
  states: (park.states ?? '')
    .split(',')
    .map((code) => code.trim())
    .filter(Boolean),
  description: park.description,
  activities: park.activities?.map((a) => a.name) || [],
  historicalRelevance: park.topics?.map((t) => t.name) || [],
  npsLink: `https://www.nps.gov/${park.parkCode}`,
  directions: park.directionsUrl || '',
  geolocation: {
    latitude: parseFloat(park.latitude) || null,
    longitude: parseFloat(park.longitude) || null,
  },
});

export class ParksCatalog {
  constructor(
    private apiClient: Pick<typeof axios, 'get'>,
    private apiKey: string,
    private parkModel: Pick<
      typeof Park,
      'bulkWrite' | 'findOne' | 'countDocuments'
    >,
    private now: () => number,
  ) {}

  /**
   * Upserts every NPS park into Mongo with one bulkWrite
   * @returns the number of parks written
   */
  async sync(): Promise<number> {
    const { data } = await this.apiClient.get<{ data?: NpsPark[] }>(
      NPS_PARKS_URL,
      {
        params: { limit: NPS_PARKS_LIMIT },
        headers: { 'X-Api-Key': this.apiKey },
        timeout: UPSTREAM_TIMEOUT_MS,
      },
    );
    if (!data?.data?.length) {
      throw new UpstreamUnavailableError('NPS');
    }

    await this.parkModel.bulkWrite(
      data.data.map((park) => ({
        updateOne: {
          filter: { parkId: park.id },
          update: { $set: toStoredPark(park) },
          upsert: true,
        },
      })),
    );
    return data.data.length;
  }

  /**
   * Syncs when the collection is empty, the newest row is over a day old, or
   * a row lacks `states` or coordinates (as rows from an older version do).
   * `sync()` rewrites every row, so the newest `updatedAt` is the last full sync.
   */
  async syncIfStale(): Promise<void> {
    if (await this.isStale()) {
      await this.sync();
    }
  }

  private async isStale(): Promise<boolean> {
    const newest = await this.parkModel.findOne(
      {},
      { updatedAt: 1 },
      {
        sort: { updatedAt: -1 },
        lean: true,
      },
    );
    if (!newest?.updatedAt) {
      return true;
    }
    if (this.now() - newest.updatedAt.getTime() > STALE_AFTER_MS) {
      return true;
    }
    return (await this.parkModel.countDocuments(INCOMPLETE_ROW)) > 0;
  }
}
