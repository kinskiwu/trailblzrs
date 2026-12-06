import type {
  PlanRequest,
  Place,
  TripExtras,
  TripRoute,
  VehicleSettings,
} from '../types.js';

export type Validation<T> =
  | { ok: true; value: T }
  | { ok: false; message: string };

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const MIN_DRIVE_HOURS = 1;
const MAX_DRIVE_HOURS = 12;
const DEFAULT_TRIP_LIST_LIMIT = 20;
const MAX_TRIP_LIST_LIMIT = 100;
const WHOLE_NUMBER_PATTERN = /^\d+$/;

const fail = (message: string) => ({ ok: false, message }) as const;
const pass = <T>(value: T) => ({ ok: true, value }) as const;

type UnknownRecord = Record<string, unknown>;

const isRecord = (value: unknown): value is UnknownRecord =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === 'string' && value.trim().length > 0;

const isNumberInRange = (
  value: unknown,
  min: number,
  max: number,
): value is number => typeof value === 'number' && value >= min && value <= max;

const isIntegerInRange = (
  value: unknown,
  min: number,
  max: number,
): value is number =>
  isNumberInRange(value, min, max) && Number.isInteger(value);

const isCalendarDate = (value: unknown): value is string => {
  if (typeof value !== 'string' || !DATE_PATTERN.test(value)) return false;
  const time = Date.parse(`${value}T00:00:00Z`);
  return !Number.isNaN(time) && new Date(time).toISOString().startsWith(value);
};

function validatePlace(input: unknown, name: string): Validation<Place> {
  const { label, lat, lon } = isRecord(input) ? input : ({} as UnknownRecord);
  if (!isNonEmptyString(label)) return fail(`${name}.label is required`);
  if (!isNumberInRange(lat, -90, 90)) {
    return fail(`${name}.lat must be a number from -90 to 90`);
  }
  if (!isNumberInRange(lon, -180, 180)) {
    return fail(`${name}.lon must be a number from -180 to 180`);
  }
  return pass({ label, lat, lon } as Place);
}

function validateParkIds(input: unknown): Validation<string[]> {
  if (!Array.isArray(input) || input.length === 0) {
    return fail('Add at least one park');
  }
  if (!input.every(isNonEmptyString)) {
    return fail('parkIds must be non-empty strings');
  }
  if (new Set(input).size !== input.length) {
    return fail('Each park can appear only once');
  }
  return pass(input);
}

export function validatePlanRequest(input: unknown): Validation<PlanRequest> {
  const body = isRecord(input) ? input : {};

  const start = validatePlace(body.start, 'start');
  if (!start.ok) return start;

  if (typeof body.roundTrip !== 'boolean') {
    return fail('roundTrip must be true or false');
  }

  let end: Place | undefined;
  if (!body.roundTrip) {
    if (body.end === undefined)
      return fail('end is required for a one-way trip');
    const validEnd = validatePlace(body.end, 'end');
    if (!validEnd.ok) return validEnd;
    end = validEnd.value;
  }

  const parkIds = validateParkIds(body.parkIds);
  if (!parkIds.ok) return parkIds;

  if (!isCalendarDate(body.startDate)) {
    return fail('startDate must be a valid YYYY-MM-DD date');
  }
  if (!isNumberInRange(body.maxDriveHours, MIN_DRIVE_HOURS, MAX_DRIVE_HOURS)) {
    return fail(
      `maxDriveHours must be a number from ${MIN_DRIVE_HOURS} to ${MAX_DRIVE_HOURS}`,
    );
  }

  return pass({
    start: start.value,
    ...(end && { end }),
    roundTrip: body.roundTrip,
    parkIds: parkIds.value,
    startDate: body.startDate,
    maxDriveHours: body.maxDriveHours,
  });
}

function validateVehicle(input: unknown): Validation<VehicleSettings> {
  if (!isRecord(input)) return fail('vehicle must be an object');
  const { vehicleId, label, mpg, fuelType, passengers, pricePerGallon } = input;

  if (!isIntegerInRange(vehicleId, 1, Number.MAX_SAFE_INTEGER)) {
    return fail('vehicle.vehicleId must be a positive integer');
  }
  if (!isNonEmptyString(label)) return fail('vehicle.label is required');
  if (!isNumberInRange(mpg, 5, 150)) {
    return fail('vehicle.mpg must be a number from 5 to 150');
  }
  if (!isNonEmptyString(fuelType)) return fail('vehicle.fuelType is required');
  if (!isIntegerInRange(passengers, 1, 15)) {
    return fail('vehicle.passengers must be a whole number from 1 to 15');
  }
  if (!isNumberInRange(pricePerGallon, 0, 20)) {
    return fail('vehicle.pricePerGallon must be a number from 0 to 20');
  }
  return pass({ vehicleId, label, mpg, fuelType, passengers, pricePerGallon });
}

export function validateTripExtras(input: unknown): Validation<TripExtras> {
  const { route, vehicle } = isRecord(input) ? input : ({} as UnknownRecord);
  const extras: TripExtras = {};

  if (route !== undefined) {
    if (!isRecord(route)) return fail('route must be an object');
    extras.route = route as unknown as TripRoute;
  }
  if (vehicle !== undefined) {
    const validVehicle = validateVehicle(vehicle);
    if (!validVehicle.ok) return validVehicle;
    extras.vehicle = validVehicle.value;
  }
  return pass(extras);
}

export function validateTripListLimit(input: unknown): Validation<number> {
  if (input === undefined) return pass(DEFAULT_TRIP_LIST_LIMIT);
  if (typeof input !== 'string' || !WHOLE_NUMBER_PATTERN.test(input)) {
    return fail('limit must be a whole number of at least 1');
  }
  const limit = Number(input);
  if (limit < 1) return fail('limit must be a whole number of at least 1');
  return pass(Math.min(limit, MAX_TRIP_LIST_LIMIT));
}
