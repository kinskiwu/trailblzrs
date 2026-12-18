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

/** A trip in progress opens on today's day; every other trip opens on its first. */
export const dayToOpen = (dates: string[], today: string): number => {
  const inProgress = today >= (dates[0] ?? '') && today <= (dates.at(-1) ?? '');
  return inProgress ? dates.filter((date) => date <= today).length - 1 : 0;
};
