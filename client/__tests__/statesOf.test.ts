import { statesOf } from '../src/lib/statesOf';

describe('statesOf', () => {
  test('names every state a park spans', () => {
    expect(statesOf({ state: 'NM', states: ['MO', 'AR', 'NM', 'CA'] })).toBe(
      'MO, AR, NM, CA',
    );
  });

  test.each([
    { states: undefined, label: 'UT' },
    { states: [], label: 'UT' },
  ])(
    'falls back to the address state when states is $states',
    ({ states, label }) => {
      expect(statesOf({ state: 'UT', states })).toBe(label);
    },
  );
});
