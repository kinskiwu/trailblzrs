import {
  validateTripRename,
  validateTripReplace,
} from '../src/validation/trips.js';

const parkSelections = [{ parkId: 'park-a', visitDate: '2026-12-10' }];
const BAD_REVISION = 'revision must be a whole number of 0 or more';

describe('validateTripRename', () => {
  test.each([
    ['a name and revision', { name: 'Fall trip', revision: 2 }, 'Fall trip'],
    ['a trimmed name', { name: ' Fall trip ', revision: 0 }, 'Fall trip'],
    ['a blank name, which clears it', { name: '   ', revision: 1 }, undefined],
  ])('accepts %s', (_label, body, name) => {
    expect(validateTripRename(body)).toEqual({
      ok: true,
      value: { name, revision: body.revision },
    });
  });

  test.each([
    ['no revision', { name: 'Fall trip' }, BAD_REVISION],
    ['a string revision', { name: 'Fall trip', revision: '1' }, BAD_REVISION],
    ['a negative revision', { name: 'Fall trip', revision: -1 }, BAD_REVISION],
    [
      'a fractional revision',
      { name: 'Fall trip', revision: 1.5 },
      BAD_REVISION,
    ],
    ['an object revision', { name: 'Fall trip', revision: {} }, BAD_REVISION],
    ['no name', { revision: 0 }, 'name must be text'],
    ['a long name', { name: 'a'.repeat(61), revision: 0 }, /at most 60/],
    ['no body', undefined, 'name must be text'],
  ])('rejects %s', (_label, body, message) => {
    const result = validateTripRename(body);

    expect(result.ok).toBe(false);
    expect(result).toEqual({
      ok: false,
      message: expect.stringMatching(message),
    });
  });
});

describe('validateTripReplace', () => {
  test('splits the revision from the trip body', () => {
    expect(
      validateTripReplace({ parkSelections, name: 'Fall trip', revision: 3 }),
    ).toEqual({
      ok: true,
      value: { revision: 3, trip: { parkSelections, name: 'Fall trip' } },
    });
  });

  test.each([
    ['no revision', { parkSelections }, BAD_REVISION],
    ['a negative revision', { parkSelections, revision: -2 }, BAD_REVISION],
    [
      'an empty park list',
      { parkSelections: [], revision: 0 },
      'Add at least one park',
    ],
  ])('rejects %s', (_label, body, message) => {
    expect(validateTripReplace(body)).toEqual({ ok: false, message });
  });
});
