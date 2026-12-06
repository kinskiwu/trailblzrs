import {
  daysUntil,
  formatDateRange,
  formatDay,
  formatWeekday,
} from '../src/lib/tripLabel';

describe('tripLabel', () => {
  test('formatDateRange shows "Dec 7 – 12" within a month and "Dec 28 – Jan 3" across months', () => {
    expect(formatDateRange('2026-12-07', '2026-12-12')).toBe('Dec 7 – 12');
    expect(formatDateRange('2026-12-28', '2027-01-03')).toBe('Dec 28 – Jan 3');
    expect(formatDateRange('2026-12-07', '2026-12-07')).toBe('Dec 7');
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
});
