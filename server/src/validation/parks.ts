import { ValidationError } from '../errors.js';
import {
  CAMP_VALUES,
  DESIGNATION_GROUPS,
  FILTER_CAPS,
  MAX_ACTIVITY_LENGTH,
  SCENERY_GROUPS,
  STATES,
} from '../services/parkVocabulary.js';
import type { ParkFilters } from '../types.js';

type Query = Record<string, unknown>;

const STATE_CODES: readonly string[] = STATES.map(([code]) => code);
const TYPE_VALUES: readonly string[] = DESIGNATION_GROUPS.map((g) => g.value);
const SCENE_VALUES: readonly string[] = SCENERY_GROUPS.map((g) => g.value);

const single = (query: Query, name: string) => {
  const value = query[name];
  if (value !== undefined && typeof value !== 'string') {
    throw new ValidationError(`${name} must be a single value`);
  }
  return value?.trim() ?? '';
};

const toList = (query: Query, name: string, fold: (value: string) => string) =>
  [
    ...new Set(
      single(query, name)
        .split(',')
        .map((item) => fold(item.trim()))
        .filter(Boolean),
    ),
  ].sort();

const capped = (name: keyof typeof FILTER_CAPS, values: string[]) => {
  if (values.length > FILTER_CAPS[name]) {
    throw new ValidationError(
      `${name} accepts at most ${FILTER_CAPS[name]} values`,
    );
  }
  return values;
};

const fromVocabulary = (
  query: Query,
  name: 'state' | 'type' | 'scene',
  fold: (value: string) => string,
  allowed: readonly string[],
) => {
  const values = toList(query, name, fold);
  const unknown = values.find((value) => !allowed.includes(value));
  if (unknown) {
    throw new ValidationError(
      `Unknown ${name} "${unknown}". Allowed: ${allowed.join(', ')}`,
    );
  }
  return name === 'type' ? values : capped(name, values);
};

const activities = (query: Query) => {
  const values = capped(
    'act',
    toList(query, 'act', (value) => value),
  );
  if (values.some((value) => value.length > MAX_ACTIVITY_LENGTH)) {
    throw new ValidationError(
      `act values are at most ${MAX_ACTIVITY_LENGTH} characters`,
    );
  }
  return values;
};

const isFlag = (query: Query, name: 'free' | 'pets' | 'winter') => {
  const value = single(query, name);
  if (value && value !== '1') {
    throw new ValidationError(`${name} must be 1`);
  }
  return value === '1';
};

const camp = (query: Query) => {
  const value = single(query, 'camp').toLowerCase();
  if (value && !CAMP_VALUES.some((allowed) => allowed === value)) {
    throw new ValidationError(
      `Unknown camp "${value}". Allowed: ${CAMP_VALUES.join(', ')}`,
    );
  }
  return (value || null) as ParkFilters['camp'];
};

/**
 * @throws ValidationError naming the allowed values when a param is unknown or over its cap
 */
export const validateParkFilters = (query: Query): ParkFilters => {
  const q = single(query, 'q');
  return {
    ...(q && { q }),
    state: fromVocabulary(query, 'state', (v) => v.toUpperCase(), STATE_CODES),
    type: fromVocabulary(query, 'type', (v) => v.toLowerCase(), TYPE_VALUES),
    act: activities(query),
    scene: fromVocabulary(query, 'scene', (v) => v.toLowerCase(), SCENE_VALUES),
    free: isFlag(query, 'free'),
    camp: camp(query),
    pets: isFlag(query, 'pets'),
    winter: isFlag(query, 'winter'),
  };
};
