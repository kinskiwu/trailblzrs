import axios from 'axios';
import type { ApiResponse, Park, ParkAlert, ParkPin } from '../types';

export interface ParksPageQuery {
  page: number;
  state: string | null;
  q?: string;
}

export interface ParksPage {
  parks: Park[];
  pageCount: number;
}

export interface ParkPinsQuery {
  state?: string;
  q?: string;
}

export const PARKS_PAGE_SIZE = 6;

export class ParksApi {
  constructor(
    private http: Pick<typeof axios, 'get' | 'post' | 'put'> = axios,
  ) {}

  async getParks({ page, state, q }: ParksPageQuery): Promise<ParksPage> {
    const { data } = await this.http.get<
      ApiResponse<{ parks: Park[]; total: number }>
    >('/api/parks', {
      params: { page, limit: PARKS_PAGE_SIZE, state, q },
    });
    if (!data.success) throw new Error(data.message);
    return {
      parks: data.data.parks,
      pageCount: Math.ceil(data.data.total / PARKS_PAGE_SIZE),
    };
  }

  async getPins({ state, q }: ParkPinsQuery): Promise<ParkPin[]> {
    const { data } = await this.http.get<ApiResponse<{ pins: ParkPin[] }>>(
      '/api/parks/pins',
      { params: { state, q } },
    );
    if (!data.success) throw new Error(data.message);
    return data.data.pins;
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
}
