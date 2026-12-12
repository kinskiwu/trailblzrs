import type { LatLon, RouteWaypoint } from '../types.js';
import {
  GeocodingUnavailableError,
  type GeocodingService,
} from './geocodingService.js';

export type ParkPlaceFinder = Pick<GeocodingService, 'findPlaceId'>;

/** Routes to the park's Google place, since its NPS centre point can sit far from any road. */
export async function parkWaypoint(
  name: string | null | undefined,
  centre: LatLon,
  finder: ParkPlaceFinder,
): Promise<RouteWaypoint> {
  if (!name) return centre;

  try {
    const placeId = await finder.findPlaceId(name, centre);
    return placeId ? { placeId } : centre;
  } catch (error) {
    if (!(error instanceof GeocodingUnavailableError)) throw error;
    console.warn(`Routing ${name} by coordinates: ${error.message}`);
    return centre;
  }
}
