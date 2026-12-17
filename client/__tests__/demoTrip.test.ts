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
    expect(days).toBe(3 + Math.ceil(miles / 300));
    expect(fuelDollars).toBe(Math.round((miles / 25) * 3.1));
    expect(demoTrip(new Set([...DEMO_START_PICKS].reverse()))).toEqual(trip);
  });

  test.each<[string, DemoParkId[], number | null]>([
    ['no picks', [], null],
    ['one park is its Las Vegas leg there and back', ['zion'], 320],
  ])('%s', (_name, picks, miles) => {
    expect(demoTrip(new Set(picks))?.miles ?? null).toBe(miles);
  });
});
