import type { Leg, PlannedDay, RouteLeg, StoredDay } from '../types.js';

export const METRES_PER_MILE = 1609.344;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

export interface DayPlanInput {
  parkIds: string[];
  legs: Leg[];
  startDate: string;
  maxDriveMinutes: number;
  visitMinutes: number;
  dayMinutes: number;
}

interface OpenDay {
  date: string;
  parkIds: string[];
  driveMinutes: number;
  distanceM: number;
  longDrive: boolean;
}

const legMinutes = (leg: Leg): number => Math.round(leg.durationSec / 60);

const nextDate = (date: string): string =>
  new Date(Date.parse(date) + MS_PER_DAY).toISOString().slice(0, 10);

const openDay = (date: string): OpenDay => ({
  date,
  parkIds: [],
  driveMinutes: 0,
  distanceM: 0,
  longDrive: false,
});

const toMiles = (distanceM: number): number =>
  Math.round((distanceM / METRES_PER_MILE) * 10) / 10;

const closeDay = (day: OpenDay): PlannedDay => ({
  date: day.date,
  parkIds: day.parkIds,
  driveMinutes: day.driveMinutes,
  distanceMiles: toMiles(day.distanceM),
  longDrive: day.longDrive,
});

export const describeLeg = (leg: Leg): RouteLeg => ({
  driveMinutes: legMinutes(leg),
  distanceMiles: toMiles(leg.distanceM),
});

export const planDays = ({
  parkIds,
  legs,
  startDate,
  maxDriveMinutes,
  visitMinutes,
  dayMinutes,
}: DayPlanInput): { days: PlannedDay[]; daysNeeded: number } => {
  const days: PlannedDay[] = [];
  let day = openDay(startDate);

  legs.forEach((leg, index) => {
    const driveMinutes = legMinutes(leg);
    const parkId = parkIds[index];
    const visitsAfterLeg = day.parkIds.length + (parkId === undefined ? 0 : 1);
    const dayIsFull =
      day.parkIds.length > 0 &&
      (day.driveMinutes + driveMinutes > maxDriveMinutes ||
        day.driveMinutes + driveMinutes + visitsAfterLeg * visitMinutes >
          dayMinutes);

    if (dayIsFull) {
      days.push(closeDay(day));
      day = openDay(nextDate(day.date));
    }

    day.driveMinutes += driveMinutes;
    day.distanceM += leg.distanceM;
    if (parkId !== undefined) day.parkIds.push(parkId);
    if (driveMinutes > maxDriveMinutes) day.longDrive = true;
  });

  days.push(closeDay(day));
  return { days, daysNeeded: days.length };
};

export interface DescribeDaysInput {
  days: StoredDay[];
  legs: Leg[];
  maxDriveMinutes: number;
}

/** Day `k` takes one leg per park; the last day also takes the final leg home. */
export const describeDays = ({
  days,
  legs,
  maxDriveMinutes,
}: DescribeDaysInput): PlannedDay[] => {
  let nextLeg = 0;
  return days.map((day, index) => {
    const isLastDay = index === days.length - 1;
    const legCount = day.parkIds.length + (isLastDay ? 1 : 0);
    const dayLegs = legs.slice(nextLeg, nextLeg + legCount);
    nextLeg += day.parkIds.length;

    return closeDay({
      date: day.date,
      parkIds: day.parkIds,
      driveMinutes: dayLegs.reduce((sum, leg) => sum + legMinutes(leg), 0),
      distanceM: dayLegs.reduce((sum, leg) => sum + leg.distanceM, 0),
      longDrive: dayLegs.some((leg) => legMinutes(leg) > maxDriveMinutes),
    });
  });
};
