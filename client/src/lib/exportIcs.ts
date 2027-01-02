import { createEvents, type DateArray, type EventAttributes } from 'ics';
import type { DatedTripDay, TripRoute } from '../types';

const toDateArray = (isoDate: string): DateArray => {
  const [year, month, day] = isoDate.split('-').map(Number);
  return [year, month, day];
};

// Date.UTC rolls an overflowing day into the next month and year.
const nextDay = ([year, month, day]: DateArray): DateArray => {
  const next = new Date(Date.UTC(year, month - 1, day + 1));
  return [next.getUTCFullYear(), next.getUTCMonth() + 1, next.getUTCDate()];
};

const allDayEvent = (
  tripId: string,
  date: string,
  title: string,
): EventAttributes => {
  const start = toDateArray(date);
  return {
    start,
    end: nextDay(start),
    title,
    // Calendar apps match events by this ID, so changing it would duplicate events already imported.
    uid: `${tripId}-${date.replaceAll('-', '')}@trailblzrs`,
    productId: '-//Roadies//EN',
  };
};

const finalDriveLabel = ({
  roundTrip,
  end,
}: Pick<TripRoute, 'roundTrip' | 'end'>) =>
  roundTrip ? 'Drive home' : `Drive to ${end.label}`;

// The live route ends with a park-free day when the final drive does not fit after the last park.
const finalDriveDay = (
  days: DatedTripDay[],
  route?: Pick<TripRoute, 'days'>,
) => {
  const lastRouteDay = route?.days.at(-1)?.date;
  const lastParkDay = days
    .map((day) => day.date)
    .sort()
    .at(-1);
  return lastRouteDay && lastParkDay && lastRouteDay > lastParkDay
    ? lastRouteDay
    : undefined;
};

export function toIcs({
  tripId,
  title,
  days,
  route,
}: {
  tripId: string;
  title: string;
  days: DatedTripDay[];
  route?: Pick<TripRoute, 'roundTrip' | 'end' | 'days'>;
}): string {
  const parkEvents = days.map((day) => {
    const parks = day.parkDetails.map((park) => park.parkName).join(', ');
    return allDayEvent(tripId, day.date, parks ? `${title}: ${parks}` : title);
  });
  const driveDay = finalDriveDay(days, route);
  const driveEvents =
    route && driveDay
      ? [allDayEvent(tripId, driveDay, `${title}: ${finalDriveLabel(route)}`)]
      : [];

  const { error, value } = createEvents([...parkEvents, ...driveEvents]);
  if (error || !value)
    throw error ?? new Error('Calendar export produced no output');
  return value;
}
