import type { RouteLeg, TripRoute } from '../types';

const withoutLeg = (
  drive: { driveMinutes: number; distanceMiles: number },
  leg: RouteLeg,
): RouteLeg => ({
  driveMinutes: drive.driveMinutes - leg.driveMinutes,
  distanceMiles: drive.distanceMiles - leg.distanceMiles,
});

/** The drive that gets the trip to a day's parks; the last day's own drive excludes the final leg it already counts. */
export const arrivalDrive = (
  route: TripRoute | undefined,
  date: string,
): RouteLeg | undefined => {
  const drive = route?.days.find((day) => day.date === date);
  if (!route || !drive) return undefined;
  return drive === route.days.at(-1) && route.finalLeg
    ? withoutLeg(drive, route.finalLeg)
    : drive;
};

export const finalLegLabel = (route: TripRoute) =>
  route.roundTrip ? 'Drive home' : `Drive to ${route.end.label}`;
