import type axios from 'axios';
import type { Park } from '../models/parkModel.js';
import { UpstreamUnavailableError } from '../errors.js';
import { inBatches } from './inBatches.js';
import { fetchNpsPages } from './npsPages.js';
import { designationGroupOf, entranceFeeMinOf } from './parkEnrichment.js';

const NPS_PARKS_URL = 'https://developer.nps.gov/api/v1/parks';
const NPS_PARKS_LIMIT = 1000;
const STALE_AFTER_MS = 24 * 60 * 60 * 1000;

const INCOMPLETE_ROW = {
  $or: [
    { states: { $exists: false } },
    { 'geolocation.latitude': null },
    { 'geolocation.longitude': null },
    { designationGroup: { $exists: false } },
    { entranceFeeMin: { $exists: false } },
    { topics: { $exists: false } },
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
  designation?: string;
  entranceFees?: { title: string; cost: string }[];
}

const toStoredFees = (park: NpsPark) =>
  (park.entranceFees ?? []).map(({ title, cost }) => ({
    title,
    cost: Number(cost) || 0,
  }));

const toStoredPark = (park: NpsPark) => {
  const entranceFees = toStoredFees(park);
  return {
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
    topics: park.topics?.map((t) => t.name) || [],
    designation: park.designation || '',
    designationGroup: designationGroupOf(park.designation),
    entranceFees,
    entranceFeeMin: entranceFeeMinOf(entranceFees),
    npsLink: `https://www.nps.gov/${park.parkCode}`,
    directions: park.directionsUrl || '',
    geolocation: {
      latitude: parseFloat(park.latitude) || null,
      longitude: parseFloat(park.longitude) || null,
    },
  };
};

interface ParkUpsert {
  updateOne: {
    filter: { parkId: string };
    update: { $set: ReturnType<typeof toStoredPark> };
    upsert: true;
  };
}

export class ParksCatalog {
  constructor(
    private apiClient: Pick<typeof axios, 'get'>,
    private apiKey: string,
    private parkModel: Pick<
      typeof Park,
      'bulkWrite' | 'findOne' | 'countDocuments'
    >,
    private now: () => number,
    private logger: Pick<Console, 'info'>,
  ) {}

  /**
   * Upserts every NPS park and logs each designation that falls to "Other" once.
   * @returns the park id of every `parkCode`, which the enrichment maps by
   * @throws UpstreamUnavailableError when NPS fails or lists no parks
   */
  async sync(): Promise<Map<string, string>> {
    const parkIdByCode = new Map<string, string>();
    const unmapped = new Set<string>();
    const operations: ParkUpsert[] = [];
    await fetchNpsPages<NpsPark>(
      this.apiClient,
      this.apiKey,
      NPS_PARKS_URL,
      { limit: NPS_PARKS_LIMIT },
      (parks) => {
        for (const park of parks) {
          parkIdByCode.set(park.parkCode, park.id);
          if (
            park.designation &&
            designationGroupOf(park.designation) === 'other'
          ) {
            unmapped.add(park.designation);
          }
          operations.push({
            updateOne: {
              filter: { parkId: park.id },
              update: { $set: toStoredPark(park) },
              upsert: true,
            },
          });
        }
      },
    );
    if (parkIdByCode.size === 0) {
      throw new UpstreamUnavailableError('NPS');
    }
    await inBatches(operations, (batch) => this.parkModel.bulkWrite(batch));
    for (const designation of unmapped) {
      this.logger.info(`NPS designation "${designation}" maps to Other`);
    }
    return parkIdByCode;
  }

  /**
   * A catalog is stale when it is empty, its newest row is over a day old, or
   * a row lacks `states`, coordinates, `designationGroup`, `entranceFeeMin` or
   * `topics` (as rows from an older version do).
   * `sync()` rewrites every row, so the newest `updatedAt` is the last full sync.
   */
  async isStale(): Promise<boolean> {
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
