import type { LatLon, Park, TripRoute } from '../types';

export interface NpsPoint extends LatLon {
  origin: 'nps';
}

export interface GooglePoint extends LatLon {
  origin: 'google';
}

export type LegPoint = NpsPoint | GooglePoint;

export interface LegLinks {
  google: string;
  apple?: string;
}

export interface LegEnds {
  from?: LegPoint;
  via: (LegPoint | undefined)[];
  to?: LegPoint;
}

const coordinates = ({ lat, lon }: LatLon) => `${lat},${lon}`;

// URLSearchParams would escape the commas, which Google's own links leave bare.
const directionsUrl = (
  origin: LatLon,
  waypoints: LatLon[],
  destination: LatLon,
) =>
  [
    'https://www.google.com/maps/dir/?api=1',
    `origin=${coordinates(origin)}`,
    `destination=${coordinates(destination)}`,
    ...(waypoints.length
      ? [`waypoints=${waypoints.map(coordinates).join('%7C')}`]
      : []),
    'travelmode=driving',
  ].join('&');

// Google's terms bar its geocoded places from non-Google maps (https://cloud.google.com/maps-platform/terms/maps-service-terms), so only NpsPoint compiles.
const appleDirectionsUrl = (from: NpsPoint, via: NpsPoint[], to: NpsPoint) =>
  `https://maps.apple.com/directions?${[
    `source=${coordinates(from)}`,
    `destination=${coordinates(to)}`,
    ...via.map((point) => `waypoint=${coordinates(point)}`),
    'mode=driving',
  ].join('&')}`;

const isNps = (point: LegPoint): point is NpsPoint => point.origin === 'nps';

export const legLinks = (
  from: LegPoint,
  via: LegPoint[],
  to: LegPoint,
): LegLinks => {
  const google = directionsUrl(from, via, to);
  return isNps(from) && isNps(to) && via.every(isNps)
    ? { google, apple: appleDirectionsUrl(from, via, to) }
    : { google };
};

const parkPoint = (park?: Park): NpsPoint | undefined => {
  const { latitude, longitude } = park?.geolocation ?? {};
  return typeof latitude === 'number' && typeof longitude === 'number'
    ? { origin: 'nps', lat: latitude, lon: longitude }
    : undefined;
};

const googlePoint = ({ lat, lon }: LatLon): GooglePoint => ({
  origin: 'google',
  lat,
  lon,
});

export const linksFor = ({ from, via, to }: LegEnds): LegLinks | undefined => {
  const present = (point?: LegPoint): point is LegPoint => point !== undefined;
  return from && to && via.every(present) ? legLinks(from, via, to) : undefined;
};

/** The drive into each park, in visit order: from the stop before it, the trip start for the first. */
export const parkLegEnds = (
  route: TripRoute,
  parks: Map<string, Park>,
): LegEnds[] => {
  let from: LegPoint | undefined = googlePoint(route.start);
  return route.days
    .flatMap((day) => day.parkIds)
    .map((parkId) => {
      const to = parkPoint(parks.get(parkId));
      const ends: LegEnds = { from, via: [], to };
      from = to;
      return ends;
    });
};

/** Each park day's arrival drive, keyed by date, and the final drive to the trip end. */
export const routeLegEnds = (route: TripRoute, parks: Map<string, Park>) => {
  const arrivals = new Map<string, LegEnds>();
  let from: LegPoint | undefined = googlePoint(route.start);
  for (const day of route.days) {
    if (!day.parkIds.length) continue;
    const stops = day.parkIds.map((parkId) => parkPoint(parks.get(parkId)));
    arrivals.set(day.date, { from, via: stops.slice(0, -1), to: stops.at(-1) });
    from = stops.at(-1);
  }
  const final: LegEnds = { from, via: [], to: googlePoint(route.end) };
  return { arrivals, final };
};
