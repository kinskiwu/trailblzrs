import axios from 'axios';
import { getEnv } from '../config/dotenvConfig.js';
import type { OptimizedRoute, Place } from '../types.js';
import { errorMessage } from '../utils/errorResponses.js';
import { createThrottle, type Throttle } from '../utils/throttle.js';

getEnv();

const DEFAULT_OSRM_URL = 'https://router.project-osrm.org';
const OSRM_MIN_INTERVAL_MS = 1000;
const REQUEST_TIMEOUT_MS = 8000;
const USER_AGENT = 'Trailblzrs/1.0';

interface OsrmTripResponse {
  code: string;
  waypoints: { waypoint_index: number }[];
  trips: {
    legs: { duration: number; distance: number }[];
    geometry: { coordinates: [number, number][] };
  }[];
}

export class RoutingUnavailableError extends Error {
  constructor(reason: string) {
    super(`Routing unavailable: ${reason}`);
    this.name = 'RoutingUnavailableError';
  }
}

export class RoutingService {
  constructor(
    private apiClient: Pick<typeof axios, 'get'> = axios,
    private baseUrl = process.env.OSRM_URL || DEFAULT_OSRM_URL,
    private throttle: Throttle = createThrottle(OSRM_MIN_INTERVAL_MS),
  ) {}

  /** The first point is the start; a one-way trip ends at the last point. */
  async optimize(
    points: Place[],
    opts: { roundTrip: boolean },
  ): Promise<OptimizedRoute> {
    const coordinates = points.map((p) => `${p.lon},${p.lat}`).join(';');
    const params = {
      roundtrip: opts.roundTrip,
      source: 'first',
      ...(opts.roundTrip ? {} : { destination: 'last' }),
      overview: 'full',
      geometries: 'geojson',
    };

    let body: OsrmTripResponse;
    try {
      const response = await this.throttle(() =>
        this.apiClient.get<OsrmTripResponse>(
          `${this.baseUrl}/trip/v1/driving/${coordinates}`,
          {
            params,
            headers: { 'User-Agent': USER_AGENT },
            timeout: REQUEST_TIMEOUT_MS,
          },
        ),
      );
      body = response.data;
    } catch (err) {
      throw new RoutingUnavailableError(errorMessage(err));
    }

    const trip = body.trips?.[0];
    if (body.code !== 'Ok' || !trip) {
      throw new RoutingUnavailableError(`OSRM answered ${body.code}`);
    }

    const order: number[] = [];
    body.waypoints.forEach(({ waypoint_index }, inputIndex) => {
      order[waypoint_index] = inputIndex;
    });

    return {
      order,
      legs: trip.legs.map((leg) => ({
        durationSec: leg.duration,
        distanceM: leg.distance,
      })),
      geometry: trip.geometry.coordinates,
    };
  }
}
