import axios from 'axios';
import type {
  ApiResponse,
  Place,
  PlaceSuggestion,
  PlanRequest,
  PlanResult,
} from '../types';
import { httpStatusOf } from '../lib/httpStatusOf';

export class RoutePlanningUnavailableError extends Error {}

const SERVICE_UNAVAILABLE = 503;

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

  async searchPlaces(
    text: string,
    sessionToken: string,
  ): Promise<PlaceSuggestion[]> {
    const { data } = await this.http.get<
      ApiResponse<{ suggestions: PlaceSuggestion[] }>
    >('/api/geocode', { params: { q: text, sessionToken } });
    if (!data.success) throw new Error(data.message);
    return data.data.suggestions;
  }

  async resolvePlace(placeId: string, sessionToken?: string): Promise<Place> {
    const { data } = await this.http.get<ApiResponse<{ place: Place }>>(
      '/api/geocode/place',
      { params: { placeId, sessionToken } },
    );
    if (!data.success) throw new Error(data.message);
    return data.data.place;
  }

  async reversePlace(lat: number, lon: number): Promise<Place> {
    const { data } = await this.http.get<ApiResponse<{ place: Place }>>(
      '/api/geocode/reverse',
      { params: { lat, lon } },
    );
    if (!data.success) throw new Error(data.message);
    return data.data.place;
  }

  async recentStarts(): Promise<Place[]> {
    const { data } = await this.http.get<ApiResponse<{ places: Place[] }>>(
      '/api/geocode/recent-starts',
    );
    if (!data.success) throw new Error(data.message);
    return data.data.places;
  }
}
