import axios from 'axios';
import type { LatLon, Leg, OptimizedRoute, RouteWaypoint } from '../types.js';
import { UpstreamUnavailableError } from '../utils/httpErrors.js';
import { UPSTREAM_TIMEOUT_MS } from './upstream.js';

const ROUTES_URL = 'https://routes.googleapis.com/directions/v2:computeRoutes';
const REOPEN_FIELD_MASK =
  'routes.legs.duration,routes.legs.distanceMeters,routes.polyline.geoJsonLinestring';
const PLAN_FIELD_MASK = `${REOPEN_FIELD_MASK},routes.optimizedIntermediateWaypointIndex`;

interface RoutesLeg {
  duration?: string;
  distanceMeters?: number;
}

interface GoogleRoute {
  legs: RoutesLeg[];
  polyline: { geoJsonLinestring: { coordinates: [number, number][] } };
  optimizedIntermediateWaypointIndex?: number[];
}

interface RoutesWaypoint {
  placeId?: string;
  location?: { latLng: { latitude: number; longitude: number } };
}

export class RoutingUnavailableError extends UpstreamUnavailableError {
  constructor(reason: string) {
    super(`Routing unavailable: ${reason}`);
    this.name = 'RoutingUnavailableError';
  }
}

const toWaypoint = (waypoint: RouteWaypoint): RoutesWaypoint =>
  'placeId' in waypoint
    ? { placeId: waypoint.placeId }
    : {
        location: {
          latLng: { latitude: waypoint.lat, longitude: waypoint.lon },
        },
      };

const toLeg = ({ duration, distanceMeters }: RoutesLeg): Leg => ({
  durationSec: Number.parseFloat(duration ?? '0'),
  distanceM: distanceMeters ?? 0,
});

/** Input indices in visiting order; the start is 0 and intermediate `i` is input `i + 1`. */
function visitOrder(
  intermediateCount: number,
  optimizedIndex: number[] | undefined,
  roundTrip: boolean,
): number[] {
  const hasIndex = optimizedIndex !== undefined && optimizedIndex.length > 0;
  if (!hasIndex && intermediateCount > 1) {
    throw new RoutingUnavailableError('Google Routes gave no stop order');
  }
  const intermediates = hasIndex
    ? optimizedIndex.map((index) => index + 1)
    : Array.from({ length: intermediateCount }, (_, i) => i + 1);
  return [0, ...intermediates, ...(roundTrip ? [] : [intermediateCount + 1])];
}

export class RoutingService {
  constructor(
    private apiClient: Pick<typeof axios, 'post'>,
    private apiKey: string | undefined,
  ) {}

  /** `points` is `[start, ...parks, end?]`; a one-way trip ends at the last point. */
  async optimize(
    points: LatLon[],
    opts: { roundTrip: boolean },
  ): Promise<OptimizedRoute> {
    const origin = points[0]!;
    const destination = opts.roundTrip ? origin : points[points.length - 1]!;
    const intermediates = points.slice(1, opts.roundTrip ? undefined : -1);

    const route = await this.computeRoute(
      {
        origin: toWaypoint(origin),
        destination: toWaypoint(destination),
        intermediates: intermediates.map(toWaypoint),
        optimizeWaypointOrder: true,
      },
      PLAN_FIELD_MASK,
    );

    return {
      order: visitOrder(
        intermediates.length,
        route.optimizedIntermediateWaypointIndex,
        opts.roundTrip,
      ),
      legs: route.legs.map(toLeg),
      geometry: route.polyline.geoJsonLinestring.coordinates,
    };
  }

  /** The first waypoint is the origin, the last the destination, and the rest are intermediates in the given order. */
  async directions(
    waypoints: RouteWaypoint[],
  ): Promise<{ legs: Leg[]; geometry: [number, number][] }> {
    const route = await this.computeRoute(
      {
        origin: toWaypoint(waypoints[0]!),
        destination: toWaypoint(waypoints[waypoints.length - 1]!),
        intermediates: waypoints.slice(1, -1).map(toWaypoint),
      },
      REOPEN_FIELD_MASK,
    );

    return {
      legs: route.legs.map(toLeg),
      geometry: route.polyline.geoJsonLinestring.coordinates,
    };
  }

  private async computeRoute(
    body: object,
    fieldMask: string,
  ): Promise<GoogleRoute> {
    if (!this.apiKey) {
      throw new RoutingUnavailableError('GOOGLE_MAPS_SERVER_KEY is not set');
    }
    let routes: GoogleRoute[] | undefined;
    try {
      const response = await this.apiClient.post<{ routes?: GoogleRoute[] }>(
        ROUTES_URL,
        {
          ...body,
          travelMode: 'DRIVE',
          routingPreference: 'TRAFFIC_UNAWARE',
          polylineEncoding: 'GEO_JSON_LINESTRING',
        },
        {
          headers: {
            'X-Goog-Api-Key': this.apiKey,
            'X-Goog-FieldMask': fieldMask,
          },
          timeout: UPSTREAM_TIMEOUT_MS,
        },
      );
      routes = response.data.routes;
    } catch (err) {
      // axios errors embed the request config, which carries the key.
      const status = axios.isAxiosError(err) ? err.response?.status : undefined;
      throw new RoutingUnavailableError(
        status
          ? `Google Routes answered HTTP ${status}`
          : 'Google Routes request failed',
      );
    }

    const [route] = routes ?? [];
    if (!route) {
      throw new RoutingUnavailableError('Google Routes found no route');
    }
    if (!route.legs || !route.polyline?.geoJsonLinestring?.coordinates) {
      throw new RoutingUnavailableError('Google Routes route was incomplete');
    }
    return route;
  }
}
