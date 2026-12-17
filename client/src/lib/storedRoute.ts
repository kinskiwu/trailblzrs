import type { LegacyRoute, StoredRoute, TripRoute } from '../types';

export const MAX_PLAN_PARKS = 25;
export const MAX_TRIP_DAYS = 14;

export const toStoredRoute = (route: TripRoute): StoredRoute => ({
  startPlaceId: route.start.placeId,
  endPlaceId: route.end.placeId,
  roundTrip: route.roundTrip,
  maxDriveHours: route.maxDriveHours,
  days: route.days.map(({ date, parkIds }) => ({ date, parkIds })),
});

export const isStoredRoute = (
  route: StoredRoute | LegacyRoute | undefined,
): route is StoredRoute => route !== undefined && 'startPlaceId' in route;
