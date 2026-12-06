import axios from 'axios';
import type {
  ApiResponse,
  ParkSelection,
  Trip,
  TripRoute,
  TripSummary,
  VehicleSettings,
} from '../types';

export interface TripBody {
  parkSelections: ParkSelection[];
  route?: TripRoute;
  vehicle?: VehicleSettings;
}

export class TripsApi {
  constructor(
    private http: Pick<typeof axios, 'get' | 'post' | 'put'> = axios,
  ) {}

  async getTrip(tripId: string): Promise<Trip> {
    const { data } = await this.http.get<ApiResponse<Trip>>(
      `/api/trips/${tripId}`,
    );
    if (!data.success) throw new Error(data.message);
    return data.data;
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
}
