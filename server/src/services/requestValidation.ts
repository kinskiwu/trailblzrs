import {
  PARK_SORTS,
  type LatLon,
  type ParkSort,
  type ParkSelection,
  type PlanRequest,
  type Place,
  type StoredDay,
  type StoredRoute,
  type TripExtras,
  type VehicleSettings,
} from '../types.js';

export type Validation<T> =
  { ok: true; value: T } | { ok: false; message: string };

export const MAX_PLAN_PARKS = 25;
export const MAX_TRIP_PARKS = 30;
export const MAX_PARK_ID_LENGTH = 64;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const MIN_DRIVE_HOURS = 1;
const MAX_DRIVE_HOURS = 12;
const MAX_FEES_AND_TOLLS = 100_000;
const DEFAULT_TRIP_LIST_LIMIT = 20;
const MAX_TRIP_LIST_LIMIT = 100;
const WHOLE_NUMBER_PATTERN = /^\d+$/;
export const MAX_TRIP_NAME_LENGTH = 60;

const fail = (message: string) => ({ ok: false, message }) as const;
const pass = <T>(value: T) => ({ ok: true, value }) as const;

export type TripBody = TripExtras & {
  parkSelections: ParkSelection[];
  name?: string;
};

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
  const { placeId, label, lat, lon } = isRecord(input)
    ? input
    : ({} as UnknownRecord);
  if (!isNonEmptyString(placeId)) return fail(`${name}.placeId is required`);
  if (!isNonEmptyString(label)) return fail(`${name}.label is required`);
  if (!isNumberInRange(lat, -90, 90)) {
    return fail(`${name}.lat must be a number from -90 to 90`);
  }
  if (!isNumberInRange(lon, -180, 180)) {
    return fail(`${name}.lon must be a number from -180 to 180`);
  }
  return pass({ placeId, label, lat, lon });
}

function validateParkIds(input: unknown): Validation<string[]> {
  if (!Array.isArray(input) || input.length === 0) {
    return fail('Add at least one park');
  }
  if (!input.every(isNonEmptyString)) {
    return fail('parkIds must be non-empty strings');
  }
  if (input.length > MAX_PLAN_PARKS) {
    return fail(`Plan up to ${MAX_PLAN_PARKS} parks at a time`);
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

  if (body.keepOrder !== undefined && typeof body.keepOrder !== 'boolean') {
    return fail('keepOrder must be true or false');
  }

  return pass({
    start: start.value,
    ...(end && { end }),
    roundTrip: body.roundTrip,
    parkIds: parkIds.value,
    startDate: body.startDate,
    maxDriveHours: body.maxDriveHours,
    ...(body.keepOrder !== undefined && { keepOrder: body.keepOrder }),
  });
}

function validateStoredDay(input: unknown): Validation<StoredDay> {
  const { date, parkIds } = isRecord(input) ? input : ({} as UnknownRecord);
  if (!isCalendarDate(date)) {
    return fail('route.days[].date must be a valid YYYY-MM-DD date');
  }
  if (!Array.isArray(parkIds) || !parkIds.every(isNonEmptyString)) {
    return fail('route.days[].parkIds must be non-empty strings');
  }
  return pass({ date, parkIds });
}

export function validateStoredRoute(input: unknown): Validation<StoredRoute> {
  if (!isRecord(input)) return fail('route must be an object');
  const { startPlaceId, endPlaceId, roundTrip, maxDriveHours, days } = input;

  if (!isNonEmptyString(startPlaceId)) {
    return fail('route.startPlaceId is required');
  }
  if (!isNonEmptyString(endPlaceId))
    return fail('route.endPlaceId is required');
  if (typeof roundTrip !== 'boolean') {
    return fail('route.roundTrip must be true or false');
  }
  if (roundTrip && endPlaceId !== startPlaceId) {
    return fail(
      'route.endPlaceId must equal route.startPlaceId on a round trip',
    );
  }
  if (!isNumberInRange(maxDriveHours, MIN_DRIVE_HOURS, MAX_DRIVE_HOURS)) {
    return fail(
      `route.maxDriveHours must be a number from ${MIN_DRIVE_HOURS} to ${MAX_DRIVE_HOURS}`,
    );
  }
  if (!Array.isArray(days)) return fail('route.days must be a list');

  const validDays: StoredDay[] = [];
  for (const day of days) {
    const validDay = validateStoredDay(day);
    if (!validDay.ok) return validDay;
    validDays.push(validDay.value);
  }
  const routeIds = validDays.flatMap((day) => day.parkIds);
  if (new Set(routeIds).size !== routeIds.length) {
    return fail('Each park can appear only once in route.days');
  }
  return pass({
    startPlaceId,
    endPlaceId,
    roundTrip,
    maxDriveHours,
    days: validDays,
  });
}

function validateVehicle(input: unknown): Validation<VehicleSettings> {
  if (!isRecord(input)) return fail('vehicle must be an object');
  const { vehicleId, label, mpg, fuelType, passengers, pricePerGallon } = input;

  if (
    vehicleId !== undefined &&
    !isIntegerInRange(vehicleId, 1, Number.MAX_SAFE_INTEGER)
  ) {
    return fail('vehicle.vehicleId must be a positive integer');
  }
  if (!isNonEmptyString(label)) return fail('vehicle.label is required');
  if (!isNumberInRange(mpg, 5, 150)) {
    return fail('vehicle.mpg must be a number from 5 to 150');
  }
  if (fuelType !== undefined && !isNonEmptyString(fuelType)) {
    return fail('vehicle.fuelType must not be empty');
  }
  if (!isIntegerInRange(passengers, 1, 15)) {
    return fail('vehicle.passengers must be a whole number from 1 to 15');
  }
  if (!isNumberInRange(pricePerGallon, 0, 20)) {
    return fail('vehicle.pricePerGallon must be a number from 0 to 20');
  }
  return pass({
    ...(vehicleId !== undefined && { vehicleId }),
    label,
    mpg,
    ...(fuelType !== undefined && { fuelType }),
    passengers,
    pricePerGallon,
  });
}

function validateParkSelection(
  item: unknown,
  index: number,
): Validation<ParkSelection> {
  const { parkId, visitDate } = isRecord(item) ? item : ({} as UnknownRecord);
  const label = `parkSelections[${index}]`;
  if (!isNonEmptyString(parkId)) {
    return fail(`${label}.parkId must be a non-empty string`);
  }
  if (visitDate === undefined) return pass({ parkId });
  if (!isCalendarDate(visitDate)) {
    return fail(`${label}.visitDate must be a valid YYYY-MM-DD date`);
  }
  return pass({ parkId, visitDate });
}

function validateParkSelections(input: unknown): Validation<ParkSelection[]> {
  if (!Array.isArray(input)) return fail('parkSelections must be an array');
  if (input.length > MAX_TRIP_PARKS) {
    return fail(`Save up to ${MAX_TRIP_PARKS} parks at a time`);
  }

  const selections: ParkSelection[] = [];
  for (const [index, item] of input.entries()) {
    const selection = validateParkSelection(item, index);
    if (!selection.ok) return selection;
    selections.push(selection.value);
  }
  if (new Set(selections.map(({ parkId }) => parkId)).size !== input.length) {
    return fail('Each park can appear only once');
  }
  return pass(selections);
}

function validateTripName(input: unknown): Validation<string | undefined> {
  if (typeof input !== 'string') return fail('name must be text');
  const name = input.trim();
  if (name.length > MAX_TRIP_NAME_LENGTH) {
    return fail(`name must be at most ${MAX_TRIP_NAME_LENGTH} characters`);
  }
  return pass(name || undefined);
}

const routeListsOnlyParks = (route: StoredRoute, parkIds: Set<string>) =>
  route.days.every((day) => day.parkIds.every((id) => parkIds.has(id)));

export function validateTripBody(input: unknown): Validation<TripBody> {
  const { parkSelections, route, vehicle, name, feesAndTolls } = isRecord(input)
    ? input
    : ({} as UnknownRecord);

  const selections = validateParkSelections(parkSelections);
  if (!selections.ok) return selections;
  const body: TripBody = { parkSelections: selections.value };

  if (route !== undefined) {
    const validRoute = validateStoredRoute(route);
    if (!validRoute.ok) return validRoute;
    const selectedIds = new Set(selections.value.map(({ parkId }) => parkId));
    if (!routeListsOnlyParks(validRoute.value, selectedIds)) {
      return fail('route.days[].parkIds must be selected parks');
    }
    body.route = validRoute.value;
  }
  if (vehicle !== undefined) {
    const validVehicle = validateVehicle(vehicle);
    if (!validVehicle.ok) return validVehicle;
    body.vehicle = validVehicle.value;
  }
  if (feesAndTolls !== undefined) {
    if (!isNumberInRange(feesAndTolls, 0, MAX_FEES_AND_TOLLS)) {
      return fail(
        `feesAndTolls must be a number from 0 to ${MAX_FEES_AND_TOLLS}`,
      );
    }
    body.feesAndTolls = feesAndTolls;
  }
  if (name !== undefined) {
    const validName = validateTripName(name);
    if (!validName.ok) return validName;
    if (validName.value) body.name = validName.value;
  }
  return pass(body);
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

export function validateParkId(input: unknown): Validation<string> {
  if (!isNonEmptyString(input) || input.length > MAX_PARK_ID_LENGTH) {
    return fail(`Park ID must be 1 to ${MAX_PARK_ID_LENGTH} characters`);
  }
  return pass(input);
}

const isParkSort = (value: unknown): value is ParkSort =>
  PARK_SORTS.includes(value as ParkSort);

export function validateParkSort(input: unknown): Validation<ParkSort> {
  if (input === undefined) return pass('name');
  if (!isParkSort(input)) {
    return fail(`sort must be one of ${PARK_SORTS.join(', ')}`);
  }
  return pass(input);
}

const COORDINATE_DECIMALS = 100;
const DECIMAL_PATTERN = /^-?\d+(\.\d+)?$/;

const roundedCoordinate = (input: unknown, min: number, max: number) => {
  const value =
    typeof input === 'string' && DECIMAL_PATTERN.test(input)
      ? Number(input)
      : NaN;
  return isNumberInRange(value, min, max)
    ? Math.round(value * COORDINATE_DECIMALS) / COORDINATE_DECIMALS
    : undefined;
};

/** Rounds to two decimals, about a kilometre, so a visitor's exact position never reaches the server. */
export function validateNearPoint(
  lat: unknown,
  lon: unknown,
): Validation<LatLon> {
  const roundedLat = roundedCoordinate(lat, -90, 90);
  if (roundedLat === undefined) {
    return fail('lat must be a number from -90 to 90');
  }
  const roundedLon = roundedCoordinate(lon, -180, 180);
  if (roundedLon === undefined) {
    return fail('lon must be a number from -180 to 180');
  }
  return pass({ lat: roundedLat, lon: roundedLon });
}
