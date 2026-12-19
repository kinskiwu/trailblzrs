import type { DatedTripDay, TripRoute } from '../types';

/** The visit dates, plus the date of a drive home that gets a day of its own after the last visit. */
export const tripDayDates = (
  days: DatedTripDay[],
  route?: TripRoute,
): string[] => {
  const dates = days.map((day) => day.date);
  const finalDate = route?.days.at(-1)?.date;
  return route?.finalLeg && finalDate && finalDate > (dates.at(-1) ?? finalDate)
    ? [...dates, finalDate]
    : dates;
};

export const isTripInProgress = (dates: string[], today: string): boolean =>
  dates.length > 0 && today >= dates[0]! && today <= dates.at(-1)!;

/** The index of today's day in a trip in progress, else the first. */
export const dayToOpen = (dates: string[], today: string): number =>
  isTripInProgress(dates, today)
    ? dates.filter((date) => date <= today).length - 1
    : 0;
