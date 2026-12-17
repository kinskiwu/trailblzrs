import {
  DEMO_START_PICKS,
  demoTrip,
  type DemoParkId,
} from '../src/lib/demoTrip';

describe('demoTrip', () => {
  test('the starting picks give days and fuel from the sample constants, whatever the tap order', () => {
    const trip = demoTrip(new Set(DEMO_START_PICKS));
    expect(trip).not.toBeNull();
    const { days, miles, fuelDollars } = trip!;
    expect(days).toBe(DEMO_START_PICKS.length + Math.ceil(miles / 300));
    expect(fuelDollars).toBe(Math.round((miles / 25) * 3.1));
    expect(demoTrip(new Set([...DEMO_START_PICKS].reverse()))).toEqual(trip);
  });

  test.each<[string, DemoParkId[], { miles: number; days: number } | null]>([
    ['no picks', [], null],
    [
      'one park is its Las Vegas leg there and back',
      ['zion'],
      { miles: 320, days: 3 },
    ],
    [
      'all five parks',
      ['zion', 'bryce', 'capitol-reef', 'arches', 'canyonlands'],
      { miles: 955, days: 9 },
    ],
  ])('%s', (_name, picks, expected) => {
    const trip = demoTrip(new Set(picks));
    expect(trip && { miles: trip.miles, days: trip.days }).toEqual(expected);
  });
});
