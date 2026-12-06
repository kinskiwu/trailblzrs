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

export interface ParkAlert {
  id: string;
  title: string;
  description: string;
  category: string;
  url: string;
  lastIndexedDate: string;
}

export type ApiResponse<T> =
  | { success: true; data: T }
  | { success: false; message: string; details?: string };

export interface Place {
  label: string;
  lat: number;
  lon: number;
}

export interface Leg {
  durationSec: number;
  distanceM: number;
}

export interface OptimizedRoute {
  order: number[];
  legs: Leg[];
  geometry: [number, number][];
}

export interface MenuItem {
  text: string;
  value: string;
}

export type BodyType =
  | 'minivan'
  | 'suv'
  | 'pickup'
  | 'van'
  | 'wagon'
  | 'hatchback'
  | 'sedan'
  | 'coupe';

export interface VehicleSpec {
  vehicleId: number;
  label: string;
  mpg: number;
  cityMpg: number;
  highwayMpg: number;
  fuelType: string;
  vehicleClass: string;
  bodyType: BodyType;
}

export interface FuelPrices {
  regular: number;
  midgrade: number;
  premium: number;
  diesel: number;
}

export interface PlannedDay {
  date: string;
  parkIds: string[];
  driveMinutes: number;
  distanceMiles: number;
  longDrive: boolean;
}
