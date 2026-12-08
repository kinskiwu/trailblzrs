import {
  MAX_PLAN_PARKS,
  validatePlanRequest,
  validateStoredRoute,
} from '../src/services/requestValidation.js';

const start = {
  placeId: 'place-start',
  label: 'Denver, CO',
  lat: 39.74,
  lon: -104.99,
};
const end = {
  placeId: 'place-end',
  label: 'Moab, UT',
  lat: 38.57,
  lon: -109.55,
};
const parkIds = (count: number) =>
  Array.from({ length: count }, (_, index) => `park-${index}`);
const planBody = {
  start,
  roundTrip: true,
  parkIds: parkIds(2),
  startDate: '2026-12-30',
  maxDriveHours: 6,
};

describe('validatePlanRequest', () => {
  test('accepts exactly MAX_PLAN_PARKS parks', () => {
    const result = validatePlanRequest({
      ...planBody,
      parkIds: parkIds(MAX_PLAN_PARKS),
    });

    expect(MAX_PLAN_PARKS).toBe(25);
    expect(result.ok).toBe(true);
  });

  test('rejects one park more than MAX_PLAN_PARKS and names the limit', () => {
    const result = validatePlanRequest({
      ...planBody,
      parkIds: parkIds(MAX_PLAN_PARKS + 1),
    });

    expect(result).toEqual({
      ok: false,
      message: expect.stringContaining('25'),
    });
  });

  test('keeps the placeId on start', () => {
    const result = validatePlanRequest(planBody);

    expect(result).toMatchObject({ ok: true, value: { start } });
  });

  test.each([
    ['missing', undefined],
    ['empty', ''],
    ['blank', '   '],
    ['not a string', 7],
  ])('rejects a start whose placeId is %s', (_, placeId) => {
    const result = validatePlanRequest({
      ...planBody,
      start: { ...start, placeId },
    });

    expect(result).toEqual({
      ok: false,
      message: expect.stringContaining('start.placeId'),
    });
  });

  test('rejects an end with no placeId on a one-way trip', () => {
    const { placeId: _omitted, ...endWithoutPlaceId } = end;

    const result = validatePlanRequest({
      ...planBody,
      roundTrip: false,
      end: endWithoutPlaceId,
    });

    expect(result).toEqual({
      ok: false,
      message: expect.stringContaining('end.placeId'),
    });
  });
});

describe('validateStoredRoute', () => {
  const stored = {
    startPlaceId: 'S',
    endPlaceId: 'E',
    roundTrip: false,
    maxDriveHours: 6,
    days: [{ date: '2026-12-30', parkIds: ['romo', 'grsa'] }],
  };

  test('copies exactly the five stored fields', () => {
    const result = validateStoredRoute({
      ...stored,
      geometry: [[-105, 40]],
      start: { label: 'Denver, CO', lat: 39.74, lon: -104.99 },
      end: { label: 'Moab, UT', lat: 38.57, lon: -109.55 },
      days: [
        {
          date: '2026-12-30',
          parkIds: ['romo', 'grsa'],
          driveMinutes: 60,
          distanceMiles: 62.1,
          longDrive: false,
        },
      ],
      driveMinutes: 60,
      longDrive: false,
    });

    expect(result).toEqual({ ok: true, value: stored });
  });

  test('accepts a round trip whose endPlaceId equals startPlaceId', () => {
    const result = validateStoredRoute({
      ...stored,
      roundTrip: true,
      endPlaceId: 'S',
    });

    expect(result.ok).toBe(true);
  });

  test('rejects a round trip whose endPlaceId differs from startPlaceId', () => {
    const result = validateStoredRoute({ ...stored, roundTrip: true });

    expect(result.ok).toBe(false);
  });

  test('accepts a day with no parks', () => {
    const result = validateStoredRoute({
      ...stored,
      days: [...stored.days, { date: '2026-12-31', parkIds: [] }],
    });

    expect(result).toMatchObject({
      ok: true,
      value: { days: [stored.days[0], { date: '2026-12-31', parkIds: [] }] },
    });
  });

  test.each([
    ['a missing startPlaceId', { startPlaceId: undefined }],
    ['an empty endPlaceId', { endPlaceId: '' }],
    ['a non-boolean roundTrip', { roundTrip: 'yes' }],
    ['a maxDriveHours of 0', { maxDriveHours: 0 }],
    ['days that is a string', { days: 'x' }],
    ['a day that is not an object', { days: ['x'] }],
    ['a day with a bad date', { days: [{ date: '2026-02-30', parkIds: [] }] }],
    [
      'a day with parkIds that are not strings',
      { days: [{ date: '2026-12-30', parkIds: [1] }] },
    ],
  ])('rejects %s', (_, override) => {
    const result = validateStoredRoute({ ...stored, ...override });

    expect(result.ok).toBe(false);
  });

  test.each([
    ['a string', 'north'],
    ['null', null],
    ['an array', []],
  ])('rejects %s', (_, input) => {
    expect(validateStoredRoute(input).ok).toBe(false);
  });
});
