export const VISIT_WINDOW_DAYS = 7;

const toDateInputValue = (date: Date) =>
  [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');

export const visitDateWindow = (now: Date) => {
  const lastDay = new Date(now);
  lastDay.setDate(now.getDate() + VISIT_WINDOW_DAYS);
  return { first: toDateInputValue(now), last: toDateInputValue(lastDay) };
};

export const isInVisitWindow = (value: string, now: Date) => {
  const { first, last } = visitDateWindow(now);
  return value >= first && value <= last;
};

const part = (isoDate: string, options: Intl.DateTimeFormatOptions) =>
  new Date(`${isoDate}T00:00:00Z`).toLocaleDateString('en-US', {
    ...options,
    timeZone: 'UTC',
  });

/** "Sun 14 Jun" */
export const formatVisitDate = (isoDate: string) =>
  [
    part(isoDate, { weekday: 'short' }),
    part(isoDate, { day: 'numeric' }),
    part(isoDate, { month: 'short' }),
  ].join(' ');

/** "Jun 14" */
export const shortVisitDate = (isoDate: string) =>
  `${part(isoDate, { month: 'short' })} ${part(isoDate, { day: 'numeric' })}`;

/** "June 14, 2027" */
export const longVisitDate = (isoDate: string) =>
  part(isoDate, { month: 'long', day: 'numeric', year: 'numeric' });
