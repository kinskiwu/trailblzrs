import {
  MAX_PARK_ID_LENGTH,
  MAX_PLAN_PARKS,
  MAX_TRIP_PARKS,
  validateParkId,
  validateNearPoint,
  validateParkSort,
  validatePlanRequest,
  validateStoredRoute,
  validateTripBody,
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

  test.each([true, false])('keeps keepOrder %s', (keepOrder) => {
    expect(validatePlanRequest({ ...planBody, keepOrder })).toMatchObject({
      ok: true,
      value: { keepOrder },
    });
  });

  test('rejects a keepOrder that is not true or false', () => {
    expect(validatePlanRequest({ ...planBody, keepOrder: 'yes' })).toEqual({
      ok: false,
      message: 'keepOrder must be true or false',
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
    const result = validatePlanRequest({
      ...planBody,
      roundTrip: false,
      end: { ...end, placeId: undefined },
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

  test('accepts parks spread over several days', () => {
    const days = [...stored.days, { date: '2026-12-31', parkIds: ['blca'] }];

    expect(validateStoredRoute({ ...stored, days })).toEqual({
      ok: true,
      value: { ...stored, days },
    });
  });

  test.each([
    ['within a day', [{ date: '2026-12-30', parkIds: ['romo', 'romo'] }]],
    [
      'across days',
      [...stored.days, { date: '2026-12-31', parkIds: ['romo'] }],
    ],
  ])('rejects a park repeated %s', (_, days) => {
    expect(validateStoredRoute({ ...stored, days })).toEqual({
      ok: false,
      message: 'Each park can appear only once in route.days',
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

describe('validateTripBody', () => {
  const selection = (index: number, visitDate = '2026-12-30') => ({
    parkId: `park-${index}`,
    visitDate,
  });
  const selections = (count: number) =>
    Array.from({ length: count }, (_, index) => selection(index));
  const route = {
    startPlaceId: 'S',
    endPlaceId: 'E',
    roundTrip: false,
    maxDriveHours: 6,
    days: [{ date: '2026-12-30', parkIds: ['park-0', 'park-1'] }],
  };
  const vehicle = {
    vehicleId: 1,
    label: 'Minivan',
    mpg: 25,
    fuelType: 'gas',
    passengers: 4,
    pricePerGallon: 3.5,
  };
  const body = { parkSelections: selections(2), route, vehicle };

  test('accepts a valid body and returns its selections, route and vehicle', () => {
    expect(validateTripBody(body)).toEqual({ ok: true, value: body });
  });

  const handEnteredCar = {
    label: 'Your car',
    mpg: 31,
    passengers: 3,
    pricePerGallon: 3.25,
  };

  test.each([
    ['a looked-up car', vehicle, null],
    ['a hand-entered car with no vehicleId or fuelType', handEnteredCar, null],
    ['a vehicleId of 0', { ...vehicle, vehicleId: 0 }, 'vehicle.vehicleId'],
    ['an empty fuelType', { ...vehicle, fuelType: '' }, 'vehicle.fuelType'],
    [
      'a hand-entered car with no mpg',
      { ...handEnteredCar, mpg: undefined },
      'vehicle.mpg',
    ],
  ])('vehicle: %s', (_label, input, message) => {
    const result = validateTripBody({ ...body, vehicle: input });

    expect(result).toEqual(
      message === null
        ? { ok: true, value: { ...body, vehicle: input } }
        : { ok: false, message: expect.stringContaining(message) },
    );
  });

  test.each([
    ['35.5', 35.5, null],
    ['0', 0, null],
    ['a negative amount', -1, 'feesAndTolls'],
    ['an amount above the limit', 100001, 'feesAndTolls'],
    ['text', '35', 'feesAndTolls'],
  ])('fees and tolls: %s, with no vehicle', (_label, feesAndTolls, message) => {
    const result = validateTripBody({
      parkSelections: selections(2),
      feesAndTolls,
    });

    expect(result).toEqual(
      message === null
        ? { ok: true, value: { parkSelections: selections(2), feesAndTolls } }
        : { ok: false, message: expect.stringContaining(message) },
    );
  });

  test.each([
    ['trims a name', '  Fall trip ', 'Fall trip'],
    ['drops a blank name', '   ', undefined],
    ['accepts a 60-character name', 'a'.repeat(60), 'a'.repeat(60)],
  ])('%s', (_, name, stored) => {
    const result = validateTripBody({ parkSelections: selections(1), name });

    expect(result).toEqual({
      ok: true,
      value: {
        parkSelections: selections(1),
        ...(stored && { name: stored }),
      },
    });
  });

  test.each([
    [
      'a 61-character name',
      'a'.repeat(61),
      'name must be at most 60 characters',
    ],
    ['a name that is not text', 7, 'name must be text'],
  ])('rejects %s', (_, name, message) => {
    expect(validateTripBody({ parkSelections: selections(1), name })).toEqual({
      ok: false,
      message,
    });
  });

  test.each([
    ['no parks', { parkSelections: [] }],
    ['parks with no visit date', { parkSelections: [{ parkId: 'park-0' }] }],
  ])('accepts a trip with %s and no route', (_label, input) => {
    expect(validateTripBody(input)).toEqual({ ok: true, value: input });
  });

  test('accepts exactly MAX_TRIP_PARKS selections', () => {
    const result = validateTripBody({
      parkSelections: selections(MAX_TRIP_PARKS),
    });

    expect(MAX_TRIP_PARKS).toBe(30);
    expect(result.ok).toBe(true);
  });

  test.each([
    ['a missing parkSelections', {}, 'parkSelections must be an array'],
    [
      'a visitDate that does not exist',
      { parkSelections: [selection(0, '2027-02-30')] },
      'parkSelections[0].visitDate',
    ],
    [
      'a visitDate in the wrong format',
      { parkSelections: [selection(0), selection(1, '2026/12/06')] },
      'parkSelections[1].visitDate',
    ],
    [
      'an empty parkId',
      { parkSelections: [{ parkId: '', visitDate: '2026-12-30' }] },
      'parkSelections[0].parkId',
    ],
    [
      'a selection that is not an object',
      { parkSelections: ['yose'] },
      'parkSelections[0]',
    ],
    [
      'a repeated park',
      { parkSelections: [selection(0), selection(0, '2026-12-31')] },
      'Each park can appear only once',
    ],
    [
      'one selection more than MAX_TRIP_PARKS',
      { parkSelections: selections(MAX_TRIP_PARKS + 1) },
      '30',
    ],
    [
      'a route day that lists a park outside the selections',
      {
        ...body,
        route: { ...route, days: [{ date: '2026-12-30', parkIds: ['ZZZ'] }] },
      },
      'route.days',
    ],
    [
      'route.days that is a string',
      { ...body, route: { ...route, days: 'x' } },
      'route.days',
    ],
    [
      'a vehicle with no label',
      { ...body, vehicle: { ...vehicle, label: '' } },
      'vehicle.label',
    ],
  ])('rejects %s', (_label, input, message) => {
    const result = validateTripBody(input);

    expect(result).toEqual({
      ok: false,
      message: expect.stringContaining(message),
    });
  });
});

describe('validateParkId', () => {
  test('accepts a park id of up to MAX_PARK_ID_LENGTH characters', () => {
    const parkId = 'p'.repeat(MAX_PARK_ID_LENGTH);

    expect(validateParkId(parkId)).toEqual({ ok: true, value: parkId });
  });

  test.each([
    ['one character too long', 'p'.repeat(MAX_PARK_ID_LENGTH + 1)],
    ['empty', ''],
    ['blank', '   '],
    ['not a string', 42],
  ])('rejects a park id that is %s', (_label, parkId) => {
    expect(validateParkId(parkId)).toEqual({
      ok: false,
      message: expect.stringContaining('Park ID'),
    });
  });
});

describe('validateParkSort', () => {
  test.each([
    [undefined, 'name'],
    ['name', 'name'],
    ['activities', 'activities'],
    ['nearest', 'nearest'],
  ])('reads sort %s as %s', (input, sort) => {
    expect(validateParkSort(input)).toEqual({ ok: true, value: sort });
  });

  test.each([['popular'], [''], [['name', 'activities']]])(
    'rejects sort %j',
    (input) => {
      expect(validateParkSort(input)).toEqual({
        ok: false,
        message: expect.stringContaining('sort'),
      });
    },
  );
});

describe('validateNearPoint', () => {
  test.each([
    ['38.6649', '-109.5651', { lat: 38.66, lon: -109.57 }],
    ['0', '180', { lat: 0, lon: 180 }],
    ['-90', '-180', { lat: -90, lon: -180 }],
  ])('rounds %s, %s to two decimals', (lat, lon, point) => {
    expect(validateNearPoint(lat, lon)).toEqual({ ok: true, value: point });
  });

  test.each([
    [undefined, '1', 'lat'],
    ['', '1', 'lat'],
    ['abc', '1', 'lat'],
    ['90.01', '1', 'lat'],
    [['1', '2'], '1', 'lat'],
    ['1', undefined, 'lon'],
    ['1', 'NaN', 'lon'],
    ['0x10', '1', 'lat'],
    ['1', '1e1', 'lon'],
    ['1', '-180.5', 'lon'],
  ])('rejects lat %j and lon %j, naming only %s', (lat, lon, name) => {
    expect(validateNearPoint(lat, lon)).toEqual({
      ok: false,
      message: expect.stringMatching(new RegExp(`^${name} must be`)),
    });
  });
});
