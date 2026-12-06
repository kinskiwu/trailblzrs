export interface ParkSelection {
  parkId: string;
  visitDate: string;
}

export interface Forecast {
  high: number | null;
  low: number | null;
  weather: string | null;
  windSpeed: string | null;
  humidity: number | null;
  precipitationChance: number | null;
  icon: string | null;
}

export interface ParkDetails {
  parkId: string;
  parkName: string;
  state: string;
  npsLink: string;
  directions: string;
}

export interface TripDay {
  date: string;
  parkDetails: ParkDetails[];
  forecastDetails: (Forecast & { parkId: string })[];
}

export type ApiResponse<T> =
  | { success: true; data: T }
  | { success: false; message: string; details?: string };

export interface Park {
  parkId: string;
  image?: string;
  name?: string;
  city?: string;
  state?: string;
  description?: string;
  activities: string[];
  historicalRelevance: string[];
  npsLink?: string;
  directions?: string;
  geolocation?: { latitude?: number | null; longitude?: number | null };
}
