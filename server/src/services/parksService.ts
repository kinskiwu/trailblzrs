import type axios from 'axios';
import type { InferSchemaType } from 'mongoose';
import type { Park } from '../models/parkModel.js';
import type {
  ParkAlert,
  ParkFilterDimension,
  ParkFilterOption,
  ParkFilterOptions,
  ParkFilters,
  ParkPaging,
  ParkPin,
  ParkSort,
} from '../types.js';
import {
  errorMessage,
  NotFoundError,
  UpstreamUnavailableError,
} from '../errors.js';
import { nearestFirst } from './nearestFirst.js';
import { toFacetPipeline, toParkMatch } from './parkMatch.js';
import {
  DESIGNATION_GROUPS,
  FREE_ENTRANCE_LABEL,
  SCENERY_GROUPS,
  STATES,
} from './parkVocabulary.js';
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

export const parkCodeOf = (park: {
  parkCode?: string | null;
  npsLink?: string | null;
}) => park.parkCode || park.npsLink?.split('/').filter(Boolean).pop();

type ParkMatch = ReturnType<typeof toParkMatch>;

interface FacetCount {
  _id: string | null;
  count: number;
}

interface FacetResult {
  total: { count: number }[];
  type: FacetCount[];
  state: FacetCount[];
  act: FacetCount[];
  scene: Record<string, number>[];
  free: { count: number }[];
  camp: { any: number; rv: number }[];
  pets: { count: number }[];
  winter: { count: number }[];
}

const countsOf = (rows: FacetCount[]) =>
  new Map(rows.map(({ _id, count }) => [_id, count]));

const toOptions = (
  values: readonly (readonly [string, string])[],
  counts: Map<string | null, number>,
): ParkFilterOption[] =>
  values.map(([value, label]) => ({
    value,
    label,
    count: counts.get(value) ?? 0,
  }));

const toFilterOptions = ([facets]: FacetResult[]): ParkFilterOptions => {
  const scene = facets.scene[0] ?? {};
  const options: Record<ParkFilterDimension, ParkFilterOption[]> = {
    type: toOptions(
      DESIGNATION_GROUPS.map(({ value, label }) => [value, label]),
      countsOf(facets.type),
    ),
    state: toOptions(STATES, countsOf(facets.state)),
    act: facets.act
      .flatMap(({ _id, count }) =>
        _id ? [{ value: _id, label: _id, count }] : [],
      )
      .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value)),
    scene: SCENERY_GROUPS.map(({ value, label }) => ({
      value,
      label,
      count: scene[value] ?? 0,
    })),
    free: [
      {
        value: '1',
        label: FREE_ENTRANCE_LABEL,
        count: facets.free[0]?.count ?? 0,
      },
    ],
    camp: [
      { value: 'any', label: 'Any camping', count: facets.camp[0]?.any ?? 0 },
      { value: 'rv', label: 'RV camping', count: facets.camp[0]?.rv ?? 0 },
    ],
    pets: [
      { value: '1', label: 'Dog-friendly', count: facets.pets[0]?.count ?? 0 },
    ],
    winter: [
      {
        value: '1',
        label: 'Good in winter',
        count: facets.winter[0]?.count ?? 0,
      },
    ],
  };
  return { total: facets.total[0]?.count ?? 0, options };
};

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
  async getParks(
    filters: ParkFilters,
    { page, limit, sort, near }: ParkPaging,
  ) {
    const match = toParkMatch(filters);
    const [parks, total] = await Promise.all([
      this.findPage(match, sort, near, (page - 1) * limit, limit),
      this.parkModel.countDocuments(match),
    ]);
    if (total === 0) {
      await this.assertCatalogLoaded();
    }
    return { parks, total };
  }

  private findPage(
    match: ParkMatch,
    sort: ParkSort,
    near: ParkPaging['near'],
    skip: number,
    limit: number,
  ) {
    if (sort === 'name') {
      return this.parkModel.find(match, null, {
        sort: { name: 1 },
        skip,
        limit,
        lean: true,
      });
    }
    const ordering =
      sort === 'nearest' && near ? nearestFirst(near) : MOST_ACTIVITIES_FIRST;
    return this.parkModel.aggregate<LeanPark>([
      { $match: match },
      ...ordering,
      { $skip: skip },
      { $limit: limit },
      { $project: { activityCount: 0, distanceKey: 0 } },
    ]);
  }

  /**
   * @throws UpstreamUnavailableError when the catalog has not been loaded
   */
  async getPins(filters: ParkFilters) {
    const parks = await this.parkModel.find(
      toParkMatch(filters),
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
   * @throws UpstreamUnavailableError when the catalog has not been loaded
   */
  async getFilterOptions(filters: ParkFilters): Promise<ParkFilterOptions> {
    const result = toFilterOptions(
      await this.parkModel.aggregate<FacetResult>(toFacetPipeline(filters)),
    );
    if (result.total === 0) {
      await this.assertCatalogLoaded();
    }
    return result;
  }

  async getParksByIds(parkIds: string[]) {
    return this.parkModel.find({ parkId: { $in: parkIds } });
  }

  async getParkImages(parkIds: string[]) {
    return this.parkModel.find(
      { parkId: { $in: parkIds } },
      { parkId: 1, image: 1 },
      { lean: true },
    );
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
