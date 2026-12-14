import {
  lifecycleOf,
  TRIP_RETENTION_MS,
} from '../src/services/tripLifecycle.js';

const NOW = Date.parse('2026-12-13T00:00:00Z');
const ago = (ms: number) => new Date(NOW - ms);

describe('lifecycleOf', () => {
  test.each([
    ['no deletedAt', {}, 'live'],
    ['a null deletedAt', { deletedAt: null }, 'live'],
    ['deleted just now', { deletedAt: ago(0) }, 'deleted'],
    [
      'deleted exactly at retention',
      { deletedAt: ago(TRIP_RETENTION_MS) },
      'deleted',
    ],
    [
      'deleted past retention',
      { deletedAt: ago(TRIP_RETENTION_MS + 1) },
      'purged',
    ],
  ])('%s is %s', (_, trip, expected) => {
    expect(lifecycleOf(trip, NOW, TRIP_RETENTION_MS)).toBe(expected);
  });
});
