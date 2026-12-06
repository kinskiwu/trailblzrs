import axios from 'axios';
import type {
  ApiResponse,
  ParkSelection,
  TripDay,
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

  async getTrip(tripId: string): Promise<TripDay[]> {
    const { data } = await this.http.get<
      ApiResponse<{ tripDetails: TripDay[] }>
    >(`/api/trips/${tripId}`);
    if (!data.success) throw new Error(data.message);
    return data.data.tripDetails;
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
