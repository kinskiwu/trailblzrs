import type { PlanRequest, PlanResult, Place } from '../types.js';
import { planDays } from './dayPlanner.js';
import type { ParksService } from './parksService.js';
import { RoutingUnavailableError } from './routingService.js';
import type { RoutingService } from './routingService.js';

const VISIT_MINUTES = 180;
const DAY_MINUTES = 720;
const MINUTES_PER_HOUR = 60;

export class UnknownParksError extends Error {
  constructor(public readonly parkIds: string[]) {
    super(`Unknown parks: ${parkIds.join(', ')}`);
    this.name = 'UnknownParksError';
  }
}

export interface TripPlannerDeps {
  routingService: Pick<RoutingService, 'optimize'>;
  parksService: Pick<ParksService, 'getParksByIds'>;
}

async function loadParkPlaces(
  parkIds: string[],
  parksService: TripPlannerDeps['parksService'],
): Promise<Place[]> {
  const parks = await parksService.getParksByIds(parkIds);
  const parksById = new Map(parks.map((park) => [park.parkId, park]));

  const unknownIds = parkIds.filter((parkId) => !parksById.has(parkId));
  if (unknownIds.length > 0) throw new UnknownParksError(unknownIds);

  return parkIds.map((parkId) => {
    const park = parksById.get(parkId)!;
    const { latitude, longitude } = park.geolocation ?? {};
    if (latitude == null || longitude == null) {
      throw new Error(`Park ${parkId} has no coordinates`);
    }
    return { label: park.name ?? parkId, lat: latitude, lon: longitude };
  });
}

/** Routing input is `[start, ...parks, end?]`, so park `i` sits at index `i + 1`. */
export async function planTrip(
  { start, end, roundTrip, parkIds, startDate, maxDriveHours }: PlanRequest,
  { routingService, parksService }: TripPlannerDeps,
): Promise<PlanResult> {
  const parkPlaces = await loadParkPlaces(parkIds, parksService);
  const points = [start, ...parkPlaces, ...(end ? [end] : [])];
  const { order, legs, geometry } = await routingService.optimize(points, {
    roundTrip,
  });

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
