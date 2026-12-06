import axios from 'axios';
import type {
  ApiResponse,
  ParkSelection,
  Trip,
  TripRoute,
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
    const { tripDetails, route, vehicle } = data.data;
    return { tripDetails, route, vehicle };
  }

  async createTrip(body: TripBody): Promise<string> {
    const { data } = await this.http.post<ApiResponse<{ tripId: string }>>(
      '/api/trips',
      body,
    );
    if (!data.success) throw new Error(data.message);
    return data.data.tripId;
  }
}
