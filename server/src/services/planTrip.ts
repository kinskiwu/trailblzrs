import type {
  OptimizedRoute,
  PlanRequest,
  PlanResult,
  RouteWaypoint,
} from '../types.js';
import { planDays } from './planDays.js';
import type { ParksService } from './parksService.js';
import { parkWaypoint, type ParkPlaceFinder } from './parkWaypoints.js';
import { RoutingUnavailableError } from './routingService.js';
import type { RoutingService } from './routingService.js';
import { ValidationError } from '../errors.js';

const VISIT_MINUTES = 180;
const DAY_MINUTES = 720;
const MINUTES_PER_HOUR = 60;

export interface TripPlannerDeps {
  routingService: Pick<RoutingService, 'optimize' | 'directions'>;
  parksService: Pick<ParksService, 'getParksByIds'>;
  geocodingService: ParkPlaceFinder;
}

async function loadParkWaypoints(
  parkIds: string[],
  { parksService, geocodingService }: TripPlannerDeps,
): Promise<RouteWaypoint[]> {
  const parks = await parksService.getParksByIds(parkIds);
  const parksById = new Map(parks.map((park) => [park.parkId, park]));

  const unknownIds = parkIds.filter((parkId) => !parksById.has(parkId));
  if (unknownIds.length > 0)
    throw new ValidationError(`Unknown parks: ${unknownIds.join(', ')}`);

  const centres = parkIds.map((parkId) => {
    const { name, geolocation } = parksById.get(parkId)!;
    const { latitude, longitude } = geolocation ?? {};
    if (latitude == null || longitude == null) {
      throw new Error(`Park ${parkId} has no coordinates`);
    }
    return { name, centre: { lat: latitude, lon: longitude } };
  });

  return Promise.all(
    centres.map(({ name, centre }) =>
      parkWaypoint(name, centre, geocodingService),
    ),
  );
}

async function routeInGivenOrder(
  points: RouteWaypoint[],
  roundTrip: boolean,
  routingService: TripPlannerDeps['routingService'],
): Promise<OptimizedRoute> {
  const waypoints = roundTrip ? [...points, points[0]!] : points;
  const { legs, geometry } = await routingService.directions(waypoints);
  return { order: points.map((_, index) => index), legs, geometry };
}

/** Routing input is `[start, ...parks, end?]`, so park `i` sits at index `i + 1`. */
export async function planTrip(
  {
    start,
    end,
    roundTrip,
    parkIds,
    startDate,
    maxDriveHours,
    keepOrder,
  }: PlanRequest,
  deps: TripPlannerDeps,
): Promise<PlanResult> {
  const parkWaypoints = await loadParkWaypoints(parkIds, deps);
  const points = [start, ...parkWaypoints, ...(end ? [end] : [])];
  const { order, legs, geometry } = keepOrder
    ? await routeInGivenOrder(points, roundTrip, deps.routingService)
    : await deps.routingService.optimize(points, { roundTrip });

  const visitOrder = order
    .filter((index) => index >= 1 && index <= parkIds.length)
    .map((index) => parkIds[index - 1]!);
  const legsMatchParks =
    legs.length === parkIds.length || legs.length === parkIds.length + 1;
  const visitsEveryParkOnce =
    visitOrder.length === parkIds.length &&
    new Set(visitOrder).size === parkIds.length;
  if (!visitsEveryParkOnce || !legsMatchParks) {
    throw new RoutingUnavailableError(
      'route did not match the requested parks',
    );
  }

  const { days, daysNeeded } = planDays({
    parkIds: visitOrder,
    legs,
    startDate,
    maxDriveMinutes: Math.round(maxDriveHours * MINUTES_PER_HOUR),
    visitMinutes: VISIT_MINUTES,
    dayMinutes: DAY_MINUTES,
  });

  return {
    route: {
      start,
      end: end ?? start,
      roundTrip,
      maxDriveHours,
      days,
      geometry,
    },
    parkSelections: days.flatMap((day) =>
      day.parkIds.map((parkId) => ({ parkId, visitDate: day.date })),
    ),
    daysNeeded,
  };
}
