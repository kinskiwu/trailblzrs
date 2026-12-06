import type { Leg, PlannedDay } from '../types.js';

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

const nextDate = (date: string): string =>
  new Date(Date.parse(date) + MS_PER_DAY).toISOString().slice(0, 10);

const openDay = (date: string): OpenDay => ({
  date,
  parkIds: [],
  driveMinutes: 0,
  distanceM: 0,
  longDrive: false,
});

const closeDay = (day: OpenDay): PlannedDay => ({
  date: day.date,
  parkIds: day.parkIds,
  driveMinutes: day.driveMinutes,
  distanceMiles: Math.round((day.distanceM / METRES_PER_MILE) * 10) / 10,
  longDrive: day.longDrive,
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
    const driveMinutes = Math.round(leg.durationSec / 60);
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
