import { createEvents, type DateArray } from 'ics';
import type { Park, TripDay, TripRoute } from '../types';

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

export function toGpx(route: TripRoute, stops: ExportStop[]): string {
  const stopById = new Map(stops.map((stop) => [stop.parkId, stop]));
  const waypoints = route.days
    .flatMap((day) => day.parkIds)
    .flatMap((parkId) => stopById.get(parkId) ?? [])
    .map(
      (stop) =>
        `<wpt lat="${stop.lat}" lon="${stop.lon}"><name>${escapeXml(stop.name)}</name></wpt>`,
    );
  const trackPoints = route.geometry.map(
    ([lon, lat]) => `<trkpt lat="${lat}" lon="${lon}"/>`,
  );

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<gpx version="1.1" creator="Trailblzrs" xmlns="http://www.topografix.com/GPX/1/1">',
    ...waypoints,
    `<trk><trkseg>${trackPoints.join('')}</trkseg></trk>`,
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

export function toIcs(trip: TripDay[], tripId: string): string {
  const { error, value } = createEvents(
    trip.map((day) => {
      const start = toDateArray(day.date);
      return {
        start,
        end: nextDay(start),
        title: day.parkDetails.map((park) => park.parkName).join(', '),
        uid: `${tripId}-${day.date.replaceAll('-', '')}@trailblzrs`,
        productId: '-//Trailblzrs//EN',
      };
    }),
  );
  if (error || !value)
    throw error ?? new Error('Calendar export produced no output');
  return value;
}
