import axios from 'axios';
import type { ApiResponse, PlanRequest, PlanResult, Place } from '../types';

export class RoutePlanningUnavailableError extends Error {}

const SERVICE_UNAVAILABLE = 503;

const httpStatusOf = (error: unknown): number | undefined =>
  (error as { response?: { status?: number } } | null)?.response?.status;

export class PlanApi {
  constructor(private http: Pick<typeof axios, 'get' | 'post'> = axios) {}

  async plan(request: PlanRequest): Promise<PlanResult> {
    try {
      const { data } = await this.http.post<ApiResponse<PlanResult>>(
        '/api/plan',
        request,
      );
      if (!data.success) throw new Error(data.message);
      return data.data;
    } catch (error) {
      if (httpStatusOf(error) === SERVICE_UNAVAILABLE) {
        throw new RoutePlanningUnavailableError((error as Error).message);
      }
      throw error;
    }
  }

  async searchPlaces(text: string): Promise<Place[]> {
    const { data } = await this.http.get<ApiResponse<{ places: Place[] }>>(
      '/api/geocode',
      { params: { q: text } },
    );
    if (!data.success) throw new Error(data.message);
    return data.data.places;
  }

  async reversePlace(lat: number, lon: number): Promise<Place> {
    const { data } = await this.http.get<ApiResponse<{ place: Place }>>(
      '/api/geocode/reverse',
      { params: { lat, lon } },
    );
    if (!data.success) throw new Error(data.message);
    return data.data.place;
  }
}
