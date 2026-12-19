const LOCALE = 'en-US';
export const UNTITLED_TRIP = 'New trip';
const DAY_MS = 24 * 60 * 60 * 1000;

const parseDate = (isoDate: string) => new Date(`${isoDate}T00:00:00Z`);

const format = (isoDate: string, options: Intl.DateTimeFormatOptions) =>
  parseDate(isoDate).toLocaleDateString(LOCALE, {
    ...options,
    timeZone: 'UTC',
  });

const monthDay = (isoDate: string) =>
  format(isoDate, { month: 'short', day: 'numeric' });

export const formatDateRange = (start: string, end: string) => {
  if (start === end) return monthDay(start);
  const sameMonth = start.slice(0, 7) === end.slice(0, 7);
  return `${monthDay(start)} – ${sameMonth ? format(end, { day: 'numeric' }) : monthDay(end)}`;
};

export const tripTitle = ({
  name,
  startDate,
  endDate,
}: {
  name?: string;
  startDate: string;
  endDate: string;
}) => name || (startDate ? formatDateRange(startDate, endDate) : UNTITLED_TRIP);

export const formatWeekday = (isoDate: string) =>
  format(isoDate, { weekday: 'short' });

export const formatDay = (isoDate: string) =>
  format(isoDate, { weekday: 'short', month: 'short', day: 'numeric' });

export const daysUntil = (isoDate: string, today: Date = new Date()) => {
  const todayUtc = Date.UTC(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
  );
  return Math.round((parseDate(isoDate).getTime() - todayUtc) / DAY_MS);
};

export const todayIso = (today: Date = new Date()) =>
  today.toLocaleDateString('en-CA');

export const isPastTrip = (end: string, today: Date = new Date()) =>
  daysUntil(end, today) < 0;

export const isInProgress = (
  start: string,
  end: string,
  today: Date = new Date(),
) => !!start && daysUntil(start, today) <= 0 && !isPastTrip(end, today);

export const startsInLabel = (
  start: string,
  end: string,
  today: Date = new Date(),
) => {
  if (!start || isPastTrip(end, today)) return undefined;
  const days = daysUntil(start, today);
  if (days < 0) return 'In progress';
  if (days === 0) return 'Today';
  return `In ${days} ${days === 1 ? 'day' : 'days'}`;
};
