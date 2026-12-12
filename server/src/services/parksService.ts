import type axios from 'axios';
import type { InferSchemaType } from 'mongoose';
import type { Park } from '../models/parkSchema.js';
import escapeStringRegexp from 'escape-string-regexp';
import type { ParkAlert, ParkPin, ParkSort, ParksQuery } from '../types.js';
import { errorMessage } from '../utils/errorResponses.js';
import {
  NotFoundError,
  UpstreamUnavailableError,
} from '../utils/httpErrors.js';
import { UPSTREAM_TIMEOUT_MS } from './upstream.js';

const ALERTS_URL = 'https://developer.nps.gov/api/v1/alerts';
const ALERTS_CACHE_TTL_MS = 15 * 60 * 1000;

type LeanPark = InferSchemaType<typeof Park.schema>;

const MOST_ACTIVITIES_FIRST = [
  {
    $addFields: { activityCount: { $size: { $ifNull: ['$activities', []] } } },
  },
  { $sort: { activityCount: -1, name: 1, _id: 1 } },
] as const;

interface NpsAlert extends ParkAlert {
  parkCode: string;
}

const parkCodeOf = (park: {
  parkCode?: string | null;
  npsLink?: string | null;
}) => park.parkCode || park.npsLink?.split('/').filter(Boolean).pop();

type ParkFilters = Pick<ParksQuery, 'state' | 'q'>;

const parkFilter = ({ state, q }: ParkFilters) => ({
  ...(state && { states: state.toUpperCase() }),
  ...(q && { name: { $regex: escapeStringRegexp(q), $options: 'i' } }),
});

export class ParksService {
  private alertsCache = new Map<
    string,
    { alerts: ParkAlert[]; expiresAt: number }
  >();

  constructor(
    private apiClient: Pick<typeof axios, 'get'>,
    private apiKey: string,
    private parkModel: Pick<
      typeof Park,
      | 'find'
      | 'findOne'
      | 'countDocuments'
      | 'estimatedDocumentCount'
      | 'aggregate'
    >,
    private now: () => number,
  ) {}

  /**
   * @throws UpstreamUnavailableError when the catalog has not been loaded
   */
  async getParks({ page, limit, sort, ...filters }: ParksQuery) {
    const filter = parkFilter(filters);
    const [parks, total] = await Promise.all([
      this.findPage(filter, sort, (page - 1) * limit, limit),
      this.parkModel.countDocuments(filter),
    ]);
    if (total === 0) {
      await this.assertCatalogLoaded();
    }
    return { parks, total };
  }

  private findPage(
    filter: ReturnType<typeof parkFilter>,
    sort: ParkSort,
    skip: number,
    limit: number,
  ) {
    if (sort === 'name') {
      return this.parkModel.find(filter, null, {
        sort: { name: 1 },
        skip,
        limit,
        lean: true,
      });
    }
    return this.parkModel.aggregate<LeanPark>([
      { $match: filter },
      ...MOST_ACTIVITIES_FIRST,
      { $skip: skip },
      { $limit: limit },
      { $project: { activityCount: 0 } },
    ]);
  }

  /**
   * @throws UpstreamUnavailableError when the catalog has not been loaded
   */
  async getPins(filters: ParkFilters) {
    const parks = await this.parkModel.find(
      parkFilter(filters),
      { parkId: 1, name: 1, geolocation: 1 },
      { sort: { name: 1 }, lean: true },
    );
    if (parks.length === 0) {
      await this.assertCatalogLoaded();
    }
    return parks.flatMap(({ parkId, name, geolocation }): ParkPin[] =>
      typeof geolocation?.latitude === 'number' &&
      typeof geolocation.longitude === 'number'
        ? [
            {
              parkId,
              name: name ?? '',
              lat: geolocation.latitude,
              lon: geolocation.longitude,
            },
          ]
        : [],
    );
  }

  async getParksByIds(parkIds: string[]) {
    try {
      return await this.parkModel.find({ parkId: { $in: parkIds } });
    } catch (error) {
      console.error('Error fetching parks from database:', error);
      throw new Error('Failed to fetch parks');
    }
  }

  private async assertCatalogLoaded() {
    if ((await this.parkModel.estimatedDocumentCount()) === 0) {
      throw new UpstreamUnavailableError('NPS');
    }
  }

  /**
   * Fetches current NPS alerts for a stored park, cached for 15 minutes.
   * An NPS failure yields an empty list so callers still render.
   * @throws NotFoundError when the park is not in the database
   */
  async getAlerts(parkId: string): Promise<ParkAlert[]> {
    const cached = this.alertsCache.get(parkId);
    if (cached && cached.expiresAt > this.now()) {
      return cached.alerts;
    }

    const park = await this.parkModel.findOne({ parkId });
    if (!park) {
      throw new NotFoundError('Park');
    }

    try {
      const { data } = await this.apiClient.get<{ data: NpsAlert[] }>(
        ALERTS_URL,
        {
          params: { parkCode: parkCodeOf(park) },
          headers: { 'X-Api-Key': this.apiKey },
          timeout: UPSTREAM_TIMEOUT_MS,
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
