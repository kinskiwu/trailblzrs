import type {
  CampgroundSummary,
  FacilityPlace,
  FuelNote,
  LatLon,
  VisitorCenter,
} from '../types.js';
import { PARK_FUEL_NOTES } from './parkFuelNotes.js';

const TRUSTED_ORIGINS = new Set([
  'https://www.nps.gov',
  'https://www.recreation.gov',
]);

const RESTROOM_AMENITIES = new Set([
  'Restroom',
  'Restroom - Accessible',
  'Restroom - Family',
  'Restroom - Seasonal',
  'Toilet - Flush',
  'Toilet - Vault/Composting',
]);

export interface NpsPlace {
  id: string;
  title: string;
  url?: string;
}

export interface NpsAmenity {
  name: string;
  parks: { places?: NpsPlace[] }[];
}

export interface NpsVisitorCenter {
  id: string;
  name: string;
  url?: string;
  latitude: string;
  longitude: string;
}

export const isTrustedBookingUrl = (url: unknown): url is string => {
  if (typeof url !== 'string') return false;
  const parsed = URL.parse(url);
  return (
    parsed !== null &&
    TRUSTED_ORIGINS.has(parsed.origin) &&
    parsed.username === '' &&
    parsed.password === ''
  );
};

const trustedUrl = (url: string | undefined) =>
  isTrustedBookingUrl(url) ? { url } : {};

export const toFacilityPlace = ({
  id,
  title,
  url,
}: NpsPlace): FacilityPlace => ({ id, name: title, ...trustedUrl(url) });

const toCoordinate = (value: unknown) =>
  typeof value === 'string' &&
  value.trim() !== '' &&
  Number.isFinite(Number(value))
    ? Number(value)
    : null;

export const toVisitorCenter = ({
  id,
  name,
  url,
  latitude,
  longitude,
}: NpsVisitorCenter): VisitorCenter => {
  const lat = toCoordinate(latitude);
  const lon = toCoordinate(longitude);
  return {
    id,
    name,
    ...trustedUrl(url),
    lat: lat !== null && lon !== null ? lat : null,
    lon: lat !== null && lon !== null ? lon : null,
  };
};

export const toRestrooms = (amenities: NpsAmenity[]): FacilityPlace[] => {
  const byId = new Map(
    amenities
      .filter(({ name }) => RESTROOM_AMENITIES.has(name))
      .flatMap(({ parks }) => parks.flatMap(({ places }) => places ?? []))
      .map((place) => [place.id, toFacilityPlace(place)]),
  );
  return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name));
};

// shortcut: flat-earth distance, fine inside one park; use haversine for longer ranges
const distanceTo = (origin: LatLon | null, { lat, lon }: VisitorCenter) => {
  if (lat === null || lon === null) return Infinity;
  if (!origin) return 0;
  return (
    (lat - origin.lat) ** 2 +
    ((lon - origin.lon) * Math.cos((origin.lat * Math.PI) / 180)) ** 2
  );
};

export const nearestFirst = (
  centers: VisitorCenter[],
  origin: LatLon | null,
): VisitorCenter[] =>
  [...centers].sort((a, b) => {
    const [da, db] = [distanceTo(origin, a), distanceTo(origin, b)];
    return da === db ? 0 : da - db;
  });

export const fuelInside = (parkCode: string | undefined): FuelNote =>
  parkCode && Object.hasOwn(PARK_FUEL_NOTES, parkCode)
    ? PARK_FUEL_NOTES[parkCode]
    : { fuelInside: 'unknown' };

export interface StoredCampground {
  npsId: string;
  name?: string | null;
  sites?: { total?: number | null } | null;
  amenities?: {
    toilets?: string[] | null;
    showers?: string[] | null;
    potableWater?: string[] | null;
    cellPhoneReception?: string | null;
  } | null;
  reservationUrl?: string | null;
}

export const toCampgroundSummary = ({
  npsId,
  name,
  sites,
  amenities,
  reservationUrl,
}: StoredCampground): CampgroundSummary => ({
  id: npsId,
  name: name ?? '',
  sites: sites?.total ?? null,
  toilets: amenities?.toilets ?? [],
  showers: amenities?.showers ?? [],
  water: amenities?.potableWater ?? [],
  cell: amenities?.cellPhoneReception || null,
  ...(isTrustedBookingUrl(reservationUrl) ? { reservationUrl } : {}),
});
