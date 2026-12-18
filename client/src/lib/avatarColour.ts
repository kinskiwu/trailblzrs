export const AVATAR_COLOUR_COUNT = 7;

export const avatarColourIndex = (userId: string): number =>
  [...userId].reduce(
    (hash, character) => (hash * 31 + character.charCodeAt(0)) >>> 0,
    0,
  ) % AVATAR_COLOUR_COUNT;
