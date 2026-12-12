import type {
  LegacyRoute,
  ParkSelection,
  StoredDay,
  StoredRoute,
  TripRoute,
} from '../types';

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

const addToDay = (
  days: StoredDay[],
  { parkId, visitDate }: ParkSelection,
): StoredDay[] =>
  days.some((day) => day.date === visitDate)
    ? days.map((day) =>
        day.date === visitDate
          ? { ...day, parkIds: [...day.parkIds, parkId] }
          : day,
      )
    : [...days, { date: visitDate, parkIds: [parkId] }].sort((a, b) =>
        a.date.localeCompare(b.date),
      );

/** The route an edit saves without re-planning: visit order kept, added parks on their visit date. */
export const fitRouteToSelections = (
  route: StoredRoute,
  selections: ParkSelection[],
): StoredRoute | null => {
  const selectedIds = new Set(selections.map(({ parkId }) => parkId));
  const routedIds = new Set(route.days.flatMap(({ parkIds }) => parkIds));
  const keptDays = route.days.map(({ date, parkIds }) => ({
    date,
    parkIds: parkIds.filter((parkId) => selectedIds.has(parkId)),
  }));
  const days = selections
    .filter(({ parkId }) => !routedIds.has(parkId))
    .reduce(addToDay, keptDays)
    .filter(({ parkIds }) => parkIds.length > 0);

  const keptRoutedPark = keptDays.some(({ parkIds }) => parkIds.length > 0);
  const parkCount = days.reduce((sum, { parkIds }) => sum + parkIds.length, 0);
  const fits =
    keptRoutedPark &&
    parkCount <= MAX_PLAN_PARKS &&
    days.length <= MAX_TRIP_DAYS;
  return fits ? { ...route, days } : null;
};
