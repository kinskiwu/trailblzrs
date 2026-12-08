import axios from 'axios';
import type { ApiResponse, Forecast } from '../types';

export class ForecastApi {
  constructor(private http: Pick<typeof axios, 'get'> = axios) {}

  async getForecast(parkId: string, visitDate: string): Promise<Forecast> {
    const { data } = await this.http.get<ApiResponse<Forecast>>(
      '/api/forecast',
      { params: { parkId, visitDate } },
    );
    if (!data.success) throw new Error(data.message);
    return data.data;
  }
}
