import {
  daysUntil,
  formatDateRange,
  formatDay,
  formatWeekday,
  isInProgress,
  isPastTrip,
  startsInLabel,
  todayIso,
  tripTitle,
} from '../src/lib/tripLabel';

describe('tripLabel', () => {
  test('todayIso is the local calendar date', () => {
    expect(todayIso(new Date(2026, 11, 7, 23, 30))).toBe('2026-12-07');
  });

  test('formatDateRange shows "Dec 7 – 12" within a month and "Dec 28 – Jan 3" across months', () => {
    expect(formatDateRange('2026-12-07', '2026-12-12')).toBe('Dec 7 – 12');
    expect(formatDateRange('2026-12-28', '2027-01-03')).toBe('Dec 28 – Jan 3');
    expect(formatDateRange('2026-12-07', '2026-12-07')).toBe('Dec 7');
  });

  test('a trip with no dates is titled "New trip" and never starts in a number of days', () => {
    expect(tripTitle({ startDate: '', endDate: '' })).toBe('New trip');
    expect(tripTitle({ name: 'Fall', startDate: '', endDate: '' })).toBe(
      'Fall',
    );
    expect(startsInLabel('', '', new Date(2026, 11, 6))).toBeUndefined();
  });

  test('daysUntil counts whole days from today and is negative for past trips', () => {
    const lateEvening = new Date(2026, 11, 6, 23, 30);
    const earlyMorning = new Date(2026, 11, 6, 0, 15);

    expect(daysUntil('2026-12-07', lateEvening)).toBe(1);
    expect(daysUntil('2026-12-07', earlyMorning)).toBe(1);
    expect(daysUntil('2026-12-06', earlyMorning)).toBe(0);
    expect(daysUntil('2026-12-01', earlyMorning)).toBe(-5);
    expect(daysUntil('2027-01-02', earlyMorning)).toBe(27);
  });

  test('formatDay and formatWeekday name the day without shifting it by time zone', () => {
    expect(formatDay('2026-12-07')).toBe('Mon, Dec 7');
    expect(formatWeekday('2026-12-07')).toBe('Mon');
  });

  test.each([
    ['2026-12-09', '2026-12-12', 'In 3 days'],
    ['2026-12-07', '2026-12-07', 'In 1 day'],
    ['2026-12-06', '2026-12-08', 'Today'],
    ['2026-12-04', '2026-12-08', 'In progress'],
    ['2026-12-01', '2026-12-05', undefined],
  ])('a trip %s to %s is labelled %s', (start, end, label) => {
    const today = new Date(2026, 11, 6, 12);

    expect(startsInLabel(start, end, today)).toBe(label);
    expect(isPastTrip(end, today)).toBe(label === undefined);
  });
  test('tripTitle returns the name, else the date range', () => {
    const dates = { startDate: '2026-12-07', endDate: '2026-12-12' };
    expect(tripTitle({ name: 'Utah loop', ...dates })).toBe('Utah loop');
    expect(tripTitle(dates)).toBe(
      formatDateRange(dates.startDate, dates.endDate),
    );
    expect(tripTitle({ name: undefined, ...dates })).toBe('Dec 7 – 12');
  });

  test.each([
    {
      start: '2026-12-10',
      end: '2026-12-12',
      today: '2026-12-09',
      want: false,
    },
    { start: '2026-12-10', end: '2026-12-12', today: '2026-12-10', want: true },
    { start: '2026-12-10', end: '2026-12-12', today: '2026-12-12', want: true },
    {
      start: '2026-12-10',
      end: '2026-12-12',
      today: '2026-12-13',
      want: false,
    },
    { start: '', end: '', today: '2026-12-10', want: false },
  ])(
    'isInProgress is $want for $start to $end on $today',
    ({ start, end, today, want }) => {
      expect(isInProgress(start, end, new Date(`${today}T12:00:00`))).toBe(
        want,
      );
    },
  );
});
