import axios from 'axios';
import type { ParkFilters } from '../lib/parkFilters';
import type {
  ApiResponse,
  Park,
  ParkAlert,
  ParkFacilities,
  LatLon,
  ParkPin,
} from '../types';

export const SORT_VALUES = ['name', 'activities', 'nearest'] as const;
export type SortBy = (typeof SORT_VALUES)[number];

export interface ParksPageQuery extends ParkFilters {
  page: number;
  sort: SortBy;
  /** Where the visitor is, rounded; sent only for the nearest sort. */
  near?: LatLon;
}

export interface ParksPage {
  parks: Park[];
  pageCount: number;
  total: number;
}

export interface ParkFilterOption {
  value: string;
  label: string;
  count: number;
}

export interface ParkFilterOptions {
  total: number;
  options: Record<
    'type' | 'state' | 'act' | 'scene' | 'free' | 'camp' | 'pets' | 'winter',
    ParkFilterOption[]
  >;
}

const toParams = ({
  q,
  state,
  type,
  act,
  scene,
  free,
  camp,
  pets,
  winter,
}: ParkFilters) => ({
  q: q || undefined,
  state: state.join(',') || undefined,
  type: type.join(',') || undefined,
  act: act.join(',') || undefined,
  scene: scene.join(',') || undefined,
  free: free ? 1 : undefined,
  camp: camp ?? undefined,
  pets: pets ? 1 : undefined,
  winter: winter ? 1 : undefined,
});

// Twenty-four rows fill whole rows in two and three columns and are the server's page limit.
export const PARKS_PAGE_SIZE = 24;

export class ParksApi {
  constructor(private http: Pick<typeof axios, 'get'> = axios) {}

  async getParks({
    page,
    sort,
    near,
    ...filters
  }: ParksPageQuery): Promise<ParksPage> {
    const { data } = await this.http.get<
      ApiResponse<{ parks: Park[]; total: number }>
    >('/api/parks', {
      params: {
        page,
        limit: PARKS_PAGE_SIZE,
        sort,
        lat: near?.lat,
        lon: near?.lon,
        ...toParams(filters),
      },
    });
    if (!data.success) throw new Error(data.message);
    return {
      parks: data.data.parks,
      pageCount: Math.ceil(data.data.total / PARKS_PAGE_SIZE),
      total: data.data.total,
    };
  }

  async getPins(filters: ParkFilters): Promise<ParkPin[]> {
    const { data } = await this.http.get<ApiResponse<{ pins: ParkPin[] }>>(
      '/api/parks/pins',
      { params: toParams(filters) },
    );
    if (!data.success) throw new Error(data.message);
    return data.data.pins;
  }

  async getFilterOptions(filters: ParkFilters): Promise<ParkFilterOptions> {
    const { data } = await this.http.get<ApiResponse<ParkFilterOptions>>(
      '/api/parks/filters',
      { params: toParams(filters) },
    );
    if (!data.success) throw new Error(data.message);
    return data.data;
  }

  async getParksByIds(parkIds: string[]): Promise<Park[]> {
    const { data } = await this.http.get<ApiResponse<{ parks: Park[] }>>(
      '/api/parks',
      { params: { ids: parkIds.join(',') } },
    );
    if (!data.success) throw new Error(data.message);
    return data.data.parks;
  }

  async getAlerts(parkId: string): Promise<ParkAlert[]> {
    const { data } = await this.http.get<ApiResponse<{ alerts: ParkAlert[] }>>(
      `/api/parks/${encodeURIComponent(parkId)}/alerts`,
    );
    if (!data.success) throw new Error(data.message);
    return data.data.alerts;
  }

  async getFacilities(parkId: string): Promise<ParkFacilities> {
    const { data } = await this.http.get<ApiResponse<ParkFacilities>>(
      `/api/parks/${encodeURIComponent(parkId)}/facilities`,
    );
    if (!data.success) throw new Error(data.message);
    return data.data;
  }
}
