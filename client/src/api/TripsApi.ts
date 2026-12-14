import axios from 'axios';
import type {
  ApiResponse,
  ParkSelection,
  StoredRoute,
  Trip,
  TripRoute,
  TripSummary,
  VehicleSettings,
} from '../types';

export interface TripBody {
  parkSelections: ParkSelection[];
  route?: StoredRoute;
  vehicle?: VehicleSettings;
  name?: string;
}

export class TripsApi {
  constructor(
    private http: Pick<typeof axios, 'get' | 'post' | 'put' | 'delete'> = axios,
  ) {}

  async getTrip(tripId: string): Promise<Trip> {
    const { data } = await this.http.get<ApiResponse<Trip>>(
      `/api/trips/${tripId}`,
    );
    if (!data.success) throw new Error(data.message);
    return data.data;
  }

  async getTripRoute(tripId: string): Promise<TripRoute> {
    const { data } = await this.http.get<ApiResponse<{ route: TripRoute }>>(
      `/api/trips/${tripId}/route`,
    );
    if (!data.success) throw new Error(data.message);
    return data.data.route;
  }

  async listTrips(): Promise<TripSummary[]> {
    const { data } =
      await this.http.get<ApiResponse<{ trips: TripSummary[] }>>('/api/trips');
    if (!data.success) throw new Error(data.message);
    return data.data.trips;
  }

  async createTrip(body: TripBody): Promise<string> {
    const { data } = await this.http.post<ApiResponse<{ tripId: string }>>(
      '/api/trips',
      body,
    );
    if (!data.success) throw new Error(data.message);
    return data.data.tripId;
  }

  async updateTrip(tripId: string, body: TripBody): Promise<string> {
    const { data } = await this.http.put<ApiResponse<{ tripId: string }>>(
      `/api/trips/${tripId}`,
      body,
    );
    if (!data.success) throw new Error(data.message);
    return data.data.tripId;
  }

  async deleteTrip(tripId: string): Promise<void> {
    await this.http.delete(`/api/trips/${tripId}`);
  }

  async restoreTrip(tripId: string): Promise<void> {
    await this.http.post(`/api/trips/${tripId}/restore`);
  }
}
