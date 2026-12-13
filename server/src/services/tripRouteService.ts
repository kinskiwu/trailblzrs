import type { RouteWaypoint, StoredRoute, TripRoute } from '../types.js';
import { NotFoundError } from '../errors.js';
import { describeDays, describeLeg } from './planDays.js';
import type { GeocodingService } from './geocodingService.js';
import type { ParksService } from './parksService.js';
import { parkWaypoint } from './parkWaypoints.js';
import { RoutingUnavailableError } from './routingService.js';
import type { RoutingService } from './routingService.js';
import type { TripsService } from './tripsService.js';

const MINUTES_PER_HOUR = 60;

export class TripRouteService {
  constructor(
    private tripsService: Pick<TripsService, 'getTripById'>,
    private parksService: Pick<ParksService, 'getParksByIds'>,
    private routingService: Pick<RoutingService, 'directions'>,
    private geocodingService: Pick<GeocodingService, 'resolve' | 'findPlaceId'>,
  ) {}

  /** Rebuilds the live route from stored place IDs; nothing it returns is stored. */
  async getTripRoute(tripId: string, viewerId: string): Promise<TripRoute> {
    const trip = await this.tripsService.getTripById(tripId, viewerId);
    if (!trip) throw new NotFoundError('Trip');

    // The schema marks every field optional; validateStoredRoute guarantees them on write.
    const stored = trip.route;
    if (!stored || !('startPlaceId' in stored) || !stored.startPlaceId) {
      throw new NotFoundError('Route');
    }

    const parkIds = stored.days.flatMap((day) => day.parkIds);
    const parkWaypoints = await this.loadParkWaypoints(parkIds);
    const waypoints: RouteWaypoint[] = [
      { placeId: stored.startPlaceId },
      ...parkWaypoints,
      { placeId: stored.endPlaceId },
    ];

    const [{ legs, geometry }, start, end] = await Promise.all([
      this.routingService.directions(waypoints),
      this.geocodingService.resolve(stored.startPlaceId),
      this.resolveEnd(stored),
    ]);
    if (legs.length !== parkIds.length + 1) {
      throw new RoutingUnavailableError('route did not match the saved parks');
    }

    return {
      start,
      end: end ?? start,
      roundTrip: stored.roundTrip,
      maxDriveHours: stored.maxDriveHours,
      days: describeDays({
        days: stored.days,
        legs,
        maxDriveMinutes: stored.maxDriveHours * MINUTES_PER_HOUR,
      }),
      finalLeg: describeLeg(legs[legs.length - 1]!),
      geometry,
    };
  }

  private resolveEnd(stored: StoredRoute) {
    return stored.endPlaceId === stored.startPlaceId
      ? Promise.resolve(undefined)
      : this.geocodingService.resolve(stored.endPlaceId);
  }

  private async loadParkWaypoints(parkIds: string[]): Promise<RouteWaypoint[]> {
    const parks = await this.parksService.getParksByIds(parkIds);
    const parksById = new Map(parks.map((park) => [park.parkId, park]));

    const centres = parkIds.map((parkId) => {
      const park = parksById.get(parkId);
      const { latitude, longitude } = park?.geolocation ?? {};
      if (latitude == null || longitude == null) {
        throw new NotFoundError('Park');
      }
      return { name: park?.name, centre: { lat: latitude, lon: longitude } };
    });

    return Promise.all(
      centres.map(({ name, centre }) =>
        parkWaypoint(name, centre, this.geocodingService),
      ),
    );
  }
}
