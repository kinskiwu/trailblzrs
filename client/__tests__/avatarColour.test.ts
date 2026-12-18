import {
  AVATAR_COLOUR_COUNT,
  avatarColourIndex,
} from '../src/lib/avatarColour';

describe('avatarColourIndex', () => {
  test.each([
    ['ana', 5],
    ['ben', 0],
    ['chloe', 4],
  ])('gives %s colour %s every time', (userId, index) => {
    expect(avatarColourIndex(userId)).toBe(index);
    expect(avatarColourIndex(userId)).toBe(index);
  });

  test.each(['', 'u1', 'a-very-long-user-id-'.repeat(50), 'ünïcödé 🚐'])(
    'stays inside the palette for %j',
    (userId) => {
      const index = avatarColourIndex(userId);
      expect(Number.isInteger(index)).toBe(true);
      expect(index).toBeGreaterThanOrEqual(0);
      expect(index).toBeLessThan(AVATAR_COLOUR_COUNT);
    },
  );
});
