import { decideToggle } from '../src/hooks/useParkToggle';
import { isInVisitWindow } from '../src/lib/visitDate';

const NOW = new Date(2026, 5, 13, 12);

describe('visit date rules', () => {
  test.each([
    ['accepts today', () => isInVisitWindow('2026-06-13', NOW), true],
    ['accepts day 7', () => isInVisitWindow('2026-06-20', NOW), true],
    ['rejects yesterday', () => isInVisitWindow('2026-06-12', NOW), false],
    ['rejects day 8', () => isInVisitWindow('2026-06-21', NOW), false],
    ['rejects an empty date', () => isInVisitWindow('', NOW), false],
    [
      'removes a picked park',
      () => decideToggle({ isSelected: true, visitDate: null, now: NOW }),
      'remove',
    ],
    [
      'adds an unpicked park when a date is set',
      () =>
        decideToggle({ isSelected: false, visitDate: '2026-06-14', now: NOW }),
      'add',
    ],
    [
      'asks again when the date has slipped out of the window',
      () =>
        decideToggle({ isSelected: false, visitDate: '2026-06-12', now: NOW }),
      'needDate',
    ],
    [
      'asks for a date when none is set',
      () => decideToggle({ isSelected: false, visitDate: null, now: NOW }),
      'needDate',
    ],
  ])('%s', (_, decide, expected) => {
    expect(decide()).toBe(expected);
  });
});
