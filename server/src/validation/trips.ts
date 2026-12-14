import {
  validateTripBody,
  validateTripName,
  type TripBody,
  type Validation,
} from '../services/requestValidation.js';

export interface TripRename {
  name: string | undefined;
  revision: number;
}

export interface TripReplace {
  trip: TripBody;
  revision: number;
}

const validateRevision = (input: unknown): Validation<number> =>
  Number.isSafeInteger(input) && (input as number) >= 0
    ? { ok: true, value: input as number }
    : { ok: false, message: 'revision must be a whole number of 0 or more' };

const bodyField = (body: unknown, field: string): unknown =>
  typeof body === 'object' && body !== null
    ? (body as Record<string, unknown>)[field]
    : undefined;

export const validateTripRename = (body: unknown): Validation<TripRename> => {
  const name = validateTripName(bodyField(body, 'name'));
  if (!name.ok) return name;
  const revision = validateRevision(bodyField(body, 'revision'));
  if (!revision.ok) return revision;
  return {
    ok: true,
    value: { name: name.value, revision: revision.value },
  };
};

export const validateTripReplace = (body: unknown): Validation<TripReplace> => {
  const trip = validateTripBody(body);
  if (!trip.ok) return trip;
  const revision = validateRevision(bodyField(body, 'revision'));
  if (!revision.ok) return revision;
  return { ok: true, value: { trip: trip.value, revision: revision.value } };
};
