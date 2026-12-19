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

export interface TripDay {
  date?: string;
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

export interface FacilityPlace {
  id: string;
  name: string;
  url?: string;
}

export interface VisitorCenter extends FacilityPlace {
  lat: number | null;
  lon: number | null;
}

export type FuelNote =
  | { fuelInside: 'yes' }
  | { fuelInside: 'no'; nearestTown: string }
  | { fuelInside: 'unknown' };

export interface CampgroundSummary {
  id: string;
  name: string;
  sites: number | null;
  toilets: string[];
  showers: string[];
  water: string[];
  cell: string | null;
  reservationUrl?: string;
}

export type ParkFacilities = {
  restrooms: FacilityPlace[];
  visitorCenters: VisitorCenter[];
  campgrounds: CampgroundSummary[];
  campgroundsSyncedAt: Date | null;
  checkedAt: Date;
  stale: boolean;
} & FuelNote;

export interface LatLon {
  lat: number;
  lon: number;
}

export type RouteWaypoint = { placeId: string } | LatLon;

export interface Place extends LatLon {
  placeId: string;
  label: string;
}

export type PlaceSuggestion = Pick<Place, 'placeId' | 'label'>;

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
  /** One leg into each park in visit order, then the leg to the end; the same directions call as `days`. */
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

// What a trip saved before the server stored place ids holds.
export interface LegacyRoute {
  days: StoredDay[];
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

export interface TripExtras {
  route?: StoredRoute;
  vehicle?: VehicleSettings;
  feesAndTolls?: number;
}

export interface TripLabels {
  name?: string;
  coverImage?: string;
}

export type TripSaveExtras = TripExtras & TripLabels;

export interface Trip extends Omit<TripExtras, 'route'> {
  route?: StoredRoute | LegacyRoute;
  tripId: string;
  tripDetails: TripDay[];
  createdAt: string;
  updatedAt: string;
}

export interface TripView extends Trip, TripLabels {
  revision: number;
  ownerName?: string;
  isOwner: boolean;
}

export interface TripSummary extends TripLabels {
  tripId: string;
  startDate: string;
  endDate: string;
  parkCount: number;
  updatedAt: string;
  /** Every park in stored order, dated or not. */
  parkIds: string[];
  /** The dated days, sorted by date. */
  days: { date: string; parkIds: string[] }[];
  vehicleLabel?: string;
}

export interface PlanRequest {
  start: Place;
  end?: Place;
  roundTrip: boolean;
  parkIds: string[];
  startDate: string;
  maxDriveHours: number;
  /** Visit the parks in the given order instead of the shortest one. */
  keepOrder?: boolean;
}

export interface PlanResult {
  route: TripRoute;
  parkSelections: ParkSelection[];
  daysNeeded: number;
}

export const PARK_SORTS = ['name', 'activities', 'nearest'] as const;
export type ParkSort = (typeof PARK_SORTS)[number];

export interface ParkPaging {
  page: number;
  limit: number;
  sort: ParkSort;
  /** Where the visitor is; sorting by `nearest` measures from here. */
  near?: LatLon;
}

export interface ParkFilters {
  q?: string;
  state: string[];
  type: string[];
  act: string[];
  scene: string[];
  free: boolean;
  camp: 'any' | 'rv' | null;
  pets: boolean;
  winter: boolean;
}

export type ParkFilterDimension =
  | 'state'
  | 'type'
  | 'act'
  | 'scene'
  | 'free'
  | 'camp'
  | 'pets'
  | 'winter';

export interface ParkFilterOption {
  value: string;
  label: string;
  count: number;
}

export interface ParkFilterOptions {
  total: number;
  options: Record<ParkFilterDimension, ParkFilterOption[]>;
}

export interface ParkPin {
  parkId: string;
  name: string;
  lat: number;
  lon: number;
}
