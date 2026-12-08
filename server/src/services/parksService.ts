import type axios from 'axios';
import type { Park } from '../models/parkSchema.js';
import escapeStringRegexp from 'escape-string-regexp';
import type { ParkAlert, ParkPin, ParksQuery } from '../types.js';
import { errorMessage } from '../utils/errorResponses.js';
import {
  NotFoundError,
  UpstreamUnavailableError,
} from '../utils/httpErrors.js';

const ALERTS_URL = 'https://developer.nps.gov/api/v1/alerts';
const ALERTS_CACHE_TTL_MS = 15 * 60 * 1000;
export const UPSTREAM_TIMEOUT_MS = 8000;

interface NpsAlert extends ParkAlert {
  parkCode: string;
}

const parkCodeOf = (park: {
  parkCode?: string | null;
  npsLink?: string | null;
}) => park.parkCode || park.npsLink?.split('/').filter(Boolean).pop();

const parkFilter = ({ state, q }: Omit<ParksQuery, 'page' | 'limit'>) => ({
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
      'find' | 'findOne' | 'countDocuments' | 'estimatedDocumentCount'
    >,
    private now: () => number,
  ) {}

  /**
   * Pages the stored parks by name, filtered by state and name search
   * @throws {UpstreamUnavailableError} when the catalog has not been loaded
   */
  async getParks({ page, limit, ...filters }: ParksQuery) {
    const filter = parkFilter(filters);
    const [parks, total] = await Promise.all([
      this.parkModel.find(filter, null, {
        sort: { name: 1 },
        skip: (page - 1) * limit,
        limit,
        lean: true,
      }),
      this.parkModel.countDocuments(filter),
    ]);
    if (total === 0) {
      await this.assertCatalogLoaded();
    }
    return { parks, total };
  }

  /**
   * Lists every matching park that has coordinates, for the map
   * @throws {UpstreamUnavailableError} when the catalog has not been loaded
   */
  async getPins(filters: Omit<ParksQuery, 'page' | 'limit'>) {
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

  private async assertCatalogLoaded() {
    if ((await this.parkModel.estimatedDocumentCount()) === 0) {
      throw new UpstreamUnavailableError('NPS');
    }
  }

  /**
   * Fetches current NPS alerts for a stored park, cached for 15 minutes.
   * An NPS failure yields an empty list so callers still render.
   * @throws {NotFoundError} when the park is not in the database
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
