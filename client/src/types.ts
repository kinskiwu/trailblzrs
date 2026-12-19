export interface ParkSelection {
  parkId: string;
  visitDate?: string;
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

export interface FacilityPlace {
  id: string;
  name: string;
  url?: string;
}

export interface VisitorCenter extends FacilityPlace {
  lat: number | null;
  lon: number | null;
}

export interface Campground {
  id: string;
  name: string;
  sites: number | null;
  toilets: string[];
  showers: string[];
  water: string[];
  cell: string | null;
  reservationUrl?: string;
}

export interface ParkFacilities {
  restrooms: FacilityPlace[];
  visitorCenters: VisitorCenter[];
  campgrounds: Campground[];
  campgroundsSyncedAt: string | null;
  checkedAt: string;
  stale: boolean;
  fuelInside: 'yes' | 'no' | 'unknown';
  nearestTown?: string;
}

export interface ParkAlert {
  id: string;
  title: string;
  description: string;
  category: string;
  url: string;
  lastIndexedDate: string;
}

export interface TripDay {
  date?: string;
  parkDetails: ParkDetails[];
  forecastDetails: (Forecast & { parkId: string })[];
}

/** A day of a trip that has a date; parks added before "Leave on" is set sit in a day with none. */
export type DatedTripDay = TripDay & { date: string };

export interface Trip {
  tripId: string;
  tripDetails: TripDay[];
  route?: StoredRoute | LegacyRoute;
  vehicle?: VehicleSettings;
  feesAndTolls?: number;
  name?: string;
  isOwner: boolean;
  ownerName?: string;
  revision: number;
  createdAt: string;
  updatedAt: string;
}

export interface TripSummary {
  tripId: string;
  startDate: string;
  endDate: string;
  parkCount: number;
  updatedAt: string;
  name?: string;
  coverImage?: string;
  parkImages?: string[];
  dayImages?: { date: string; image: string }[];
  vehicleLabel?: string;
}

export type ApiResponse<T> =
  | { success: true; data: T }
  | { success: false; message: string; details?: string };

export interface Park {
  parkId: string;
  parkCode?: string;
  image?: string;
  imageAlt?: string;
  imageCredit?: string;
  name?: string;
  city?: string;
  state?: string;
  states?: string[];
  description?: string;
  activities: string[];
  topics: string[];
  npsLink?: string;
  directions?: string;
  geolocation?: { latitude?: number | null; longitude?: number | null };
  /** Straight-line miles from the visitor, sent only when the list is sorted nearest first. */
  distanceMiles?: number;
}

export interface ParkPin {
  parkId: string;
  name: string;
  lat: number;
  lon: number;
}

export interface LatLon {
  lat: number;
  lon: number;
}

export interface Place {
  placeId: string;
  label: string;
  lat: number;
  lon: number;
}

export interface PlaceSuggestion {
  placeId: string;
  label: string;
}

export interface PlannedDay {
  date: string;
  parkIds: string[];
  driveMinutes: number;
  distanceMiles: number;
  longDrive: boolean;
}

export interface RouteLeg {
  driveMinutes: number;
  distanceMiles: number;
}

export interface TripRoute {
  start: Place;
  end: Place;
  roundTrip: boolean;
  maxDriveHours: number;
  days: PlannedDay[];
  /** One leg into each park in visit order, then the leg to the end. */
  legs?: RouteLeg[];
  /** The leg from the last park to the end, already counted in the last day. */
  finalLeg?: RouteLeg;
  geometry: [number, number][];
}

export interface StoredDay {
  date: string;
  parkIds: string[];
}

export interface StoredRoute {
  startPlaceId: string;
  endPlaceId: string;
  roundTrip: boolean;
  maxDriveHours: number;
  days: StoredDay[];
}

// What the client reads from a trip saved before the server stored place ids.
export interface LegacyRoute {
  days: StoredDay[];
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

// A vehicle with no vehicleId is a hand-entered car: docs/decisions/2026-12-12-hand-entered-car.md
export interface VehicleSettings {
  vehicleId?: number;
  label: string;
  mpg: number;
  fuelType?: string;
  passengers: number;
  pricePerGallon: number;
}

export type LookedUpVehicle = VehicleSettings &
  Required<Pick<VehicleSettings, 'vehicleId' | 'fuelType'>>;

export interface PlanRequest {
  start: Place;
  end?: Place;
  roundTrip: boolean;
  parkIds: string[];
  startDate: string;
  maxDriveHours: number;
  keepOrder?: boolean;
}

export interface PlanResult {
  route: TripRoute;
  parkSelections: ParkSelection[];
  daysNeeded: number;
}
