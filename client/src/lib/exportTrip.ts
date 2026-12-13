import { createEvents, type DateArray, type EventAttributes } from 'ics';
import slugify from 'slugify';
import type { LatLon, Park, TripDay, TripRoute } from '../types';

export interface ExportStop {
  parkId: string;
  name: string;
  lat: number;
  lon: number;
}

export const toExportStops = (
  parkIds: string[],
  parks: Park[],
): ExportStop[] => {
  const parksById = new Map(parks.map((park) => [park.parkId, park]));
  return parkIds.flatMap((parkId) => {
    const park = parksById.get(parkId);
    const { latitude, longitude } = park?.geolocation ?? {};
    return park && typeof latitude === 'number' && typeof longitude === 'number'
      ? [{ parkId, name: park.name ?? parkId, lat: latitude, lon: longitude }]
      : [];
  });
};

const XML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&apos;',
};

const escapeXml = (text: string) =>
  text.replace(/[&<>"']/g, (c) => XML_ESCAPES[c]);

export const exportFileName = (
  tripName: string | undefined,
  startDate: string,
  extension: string,
) => {
  const words = (tripName ?? '').replace(/[_.]/g, ' ');
  const slug = slugify(words, { lower: true, strict: true });
  return `${slug ? `${slug}-` : ''}${startDate}.${extension}`;
};

const waypoint = ({ lat, lon }: LatLon, name: string) =>
  `<wpt lat="${lat}" lon="${lon}"><name>${escapeXml(name)}</name></wpt>`;

export function toGpx({
  title,
  stops,
  route,
}: {
  title: string;
  stops: ExportStop[];
  route?: Pick<TripRoute, 'start' | 'end' | 'roundTrip'>;
}): string {
  const parks = stops.map((stop) => waypoint(stop, stop.name));
  const waypoints = route
    ? [
        waypoint(route.start, `Start: ${route.start.label}`),
        ...parks,
        ...(route.roundTrip
          ? []
          : [waypoint(route.end, `End: ${route.end.label}`)]),
      ]
    : parks;

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<gpx version="1.1" creator="Trailblzrs" xmlns="http://www.topografix.com/GPX/1/1">',
    `<metadata><name>${escapeXml(title)}</name></metadata>`,
    ...waypoints,
    '</gpx>',
    '',
  ].join('\n');
}

const toDateArray = (isoDate: string): DateArray => {
  const [year, month, day] = isoDate.split('-').map(Number);
  return [year, month, day];
};

// Date.UTC rolls an overflowing day into the next month and year.
const nextDay = ([year, month, day]: DateArray): DateArray => {
  const next = new Date(Date.UTC(year, month - 1, day + 1));
  return [next.getUTCFullYear(), next.getUTCMonth() + 1, next.getUTCDate()];
};

const allDayEvent = (
  tripId: string,
  date: string,
  title: string,
): EventAttributes => {
  const start = toDateArray(date);
  return {
    start,
    end: nextDay(start),
    title,
    uid: `${tripId}-${date.replaceAll('-', '')}@trailblzrs`,
    productId: '-//Trailblzrs//EN',
  };
};

const finalDriveLabel = ({
  roundTrip,
  end,
}: Pick<TripRoute, 'roundTrip' | 'end'>) =>
  roundTrip ? 'Drive home' : `Drive to ${end.label}`;

// The live route ends with a park-free day when the final drive does not fit after the last park.
const finalDriveDay = (days: TripDay[], route?: Pick<TripRoute, 'days'>) => {
  const lastRouteDay = route?.days.at(-1)?.date;
  const lastParkDay = days
    .map((day) => day.date)
    .sort()
    .at(-1);
  return lastRouteDay && lastParkDay && lastRouteDay > lastParkDay
    ? lastRouteDay
    : undefined;
};

export function toIcs({
  tripId,
  title,
  days,
  route,
}: {
  tripId: string;
  title: string;
  days: TripDay[];
  route?: Pick<TripRoute, 'roundTrip' | 'end' | 'days'>;
}): string {
  const parkEvents = days.map((day) => {
    const parks = day.parkDetails.map((park) => park.parkName).join(', ');
    return allDayEvent(tripId, day.date, parks ? `${title}: ${parks}` : title);
  });
  const driveDay = finalDriveDay(days, route);
  const driveEvents =
    route && driveDay
      ? [allDayEvent(tripId, driveDay, `${title}: ${finalDriveLabel(route)}`)]
      : [];

  const { error, value } = createEvents([...parkEvents, ...driveEvents]);
  if (error || !value)
    throw error ?? new Error('Calendar export produced no output');
  return value;
}

const MAX_WAYPOINTS = 3;

const coordinates = ({ lat, lon }: LatLon) => `${lat},${lon}`;

// URLSearchParams would escape the commas, which Google's own links leave bare.
export const directionsUrl = (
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

const lastOf = (points: LatLon[]) => points[points.length - 1];

const linksFrom = (
  origin: LatLon,
  stops: LatLon[],
  end: LatLon | undefined,
  forceSplit = false,
): string[] => {
  const waypointCount = end ? stops.length : stops.length - 1;
  if (!forceSplit && waypointCount <= MAX_WAYPOINTS) {
    return [
      end
        ? directionsUrl(origin, stops, end)
        : directionsUrl(origin, stops.slice(0, -1), lastOf(stops)),
    ];
  }
  const half = Math.ceil(stops.length / 2);
  const first = stops.slice(0, half);
  return [
    ...linksFrom(origin, first, undefined),
    ...linksFrom(lastOf(first), stops.slice(half), end),
  ];
};

export function buildGoogleMapsUrls({
  start,
  end,
  days,
}: {
  start: LatLon;
  end: LatLon;
  days: LatLon[][];
}): string[] {
  const parks = days.flat();
  if (parks.length <= MAX_WAYPOINTS) {
    return [directionsUrl(start, parks, end)];
  }

  let origin = start;
  return days.flatMap((stops, index) => {
    const isLastDay = index === days.length - 1;
    if (!stops.length && !isLastDay) return [];
    const dayEnd = isLastDay ? end : undefined;
    const urls = stops.length
      ? linksFrom(origin, stops, dayEnd, stops.length > MAX_WAYPOINTS)
      : [directionsUrl(origin, [], end)];
    origin = stops.length ? lastOf(stops) : origin;
    return urls;
  });
}

export function routeGoogleMapsUrls(
  { start, end, days }: Pick<TripRoute, 'start' | 'end' | 'days'>,
  stops: ExportStop[],
): string[] {
  const stopsById = new Map(stops.map((stop) => [stop.parkId, stop]));
  const dayStops = days.map((day) =>
    day.parkIds.map((parkId) => stopsById.get(parkId)),
  );
  if (dayStops.flat().some((stop) => !stop)) return [];
  return buildGoogleMapsUrls({
    start,
    end,
    days: dayStops as ExportStop[][],
  });
}
