import axios from 'axios';
import type { ApiResponse, Park } from '../types';

export interface ParksPageQuery {
  page: number;
  state: string | null;
}

export class ParksApi {
  constructor(
    private http: Pick<typeof axios, 'get' | 'post' | 'put'> = axios,
  ) {}

  async getParks({ page, state }: ParksPageQuery): Promise<Park[]> {
    const { data } = await this.http.get<ApiResponse<{ parks: Park[] }>>(
      '/api/parks',
      { params: { page, state } },
    );
    if (!data.success) throw new Error(data.message);
    return data.data.parks;
  }

  async getParksByIds(parkIds: string[]): Promise<Park[]> {
    const { data } = await this.http.get<ApiResponse<{ parks: Park[] }>>(
      '/api/parks',
      { params: { ids: parkIds.join(',') } },
    );
    if (!data.success) throw new Error(data.message);
    return data.data.parks;
  }
}
