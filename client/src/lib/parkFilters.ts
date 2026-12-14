export interface ParkFilters {
  q: string;
  state: string[];
  type: string[];
  act: string[];
  scene: string[];
  free: boolean;
  camp: 'any' | 'rv' | null;
  pets: boolean;
  winter: boolean;
}

export const NO_PARK_FILTERS: ParkFilters = {
  q: '',
  state: [],
  type: [],
  act: [],
  scene: [],
  free: false,
  camp: null,
  pets: false,
  winter: false,
};

// Every code that appears in the NPS catalog's `states` lists.
export const STATE_CODES = [
  'AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'DC', 'FL', 'GA', 'HI', 'ID',
  'IL', 'IN', 'IA', 'KS', 'KY', 'LA', 'ME', 'MD', 'MA', 'MI', 'MN', 'MS', 'MO',
  'MT', 'NE', 'NV', 'NH', 'NJ', 'NM', 'NY', 'NC', 'ND', 'OH', 'OK', 'OR', 'PA',
  'RI', 'SC', 'SD', 'TN', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY',
  'AS', 'GU', 'MP', 'PR', 'VI',
]; // prettier-ignore

// These two lists mirror DESIGNATION_GROUPS and SCENERY_GROUPS in server/src/services/parkVocabulary.ts.
export const PARK_TYPES = [
  { value: 'national-park', label: 'National Parks' },
  { value: 'national-monument', label: 'National Monuments' },
  { value: 'river-trail', label: 'Rivers, Trails and Parkways' },
  { value: 'memorial-battlefield', label: 'Memorials and Battlefields' },
  { value: 'historic', label: 'Historic Sites and Parks' },
  {
    value: 'shore-recreation',
    label: 'Shores, Preserves and Recreation Areas',
  },
  { value: 'other', label: 'Other' },
];
export const SCENERY = [
  { value: 'coast', label: 'Coast' },
  { value: 'lakes', label: 'Lakes' },
  { value: 'rivers', label: 'Rivers and waterfalls' },
  { value: 'mountains', label: 'Mountains and glaciers' },
  { value: 'canyons', label: 'Canyons and rock formations' },
  { value: 'forests', label: 'Forests' },
  { value: 'caves', label: 'Caves' },
  { value: 'volcanoes', label: 'Volcanoes and geothermal' },
  { value: 'night-sky', label: 'Night sky' },
];

// Mirrors MAX_ACTIVITY_LENGTH in server/src/services/parkVocabulary.ts.
const MAX_ACTIVITY_LENGTH = 80;

export const FILTER_KEYS = [
  'q',
  'state',
  'type',
  'act',
  'scene',
  'free',
  'camp',
  'pets',
  'winter',
];

export type ListKey = 'state' | 'type' | 'act' | 'scene';

const toLower = (value: string) => value.toLowerCase();
const LIST_RULES: Record<
  ListKey,
  {
    fold: (value: string) => string;
    allowed?: string[];
    cap?: number;
    maxLength?: number;
  }
> = {
  state: {
    fold: (value) => value.toUpperCase(),
    allowed: STATE_CODES,
    cap: 10,
  },
  type: { fold: toLower, allowed: PARK_TYPES.map(({ value }) => value) },
  act: { fold: (value) => value, cap: 8, maxLength: MAX_ACTIVITY_LENGTH },
  scene: { fold: toLower, allowed: SCENERY.map(({ value }) => value), cap: 5 },
};

const cleanList = (key: ListKey, values: string[]) => {
  const { fold, allowed, cap, maxLength = Infinity } = LIST_RULES[key];
  const kept = [
    ...new Set(
      values
        .map((value) => fold(value.trim()))
        .filter(
          (value) =>
            value &&
            value.length <= maxLength &&
            (!allowed || allowed.includes(value)),
        ),
    ),
  ].sort();
  return cap ? kept.slice(0, cap) : kept;
};

const isSaved = (params: URLSearchParams) => params.get('saved') === '1';

const readCamp = (value: string | null): ParkFilters['camp'] =>
  value === 'any' || value === 'rv' ? value : null;

/** Sorts, dedupes and drops unknown values, so equal filters read equal. Saved shows no filters. */
export const readParkFilters = (params: URLSearchParams): ParkFilters => {
  if (isSaved(params)) return NO_PARK_FILTERS;
  const list = (key: ListKey) =>
    cleanList(key, (params.get(key) ?? '').split(','));
  return {
    q: params.get('q') ?? '',
    state: list('state'),
    type: list('type'),
    act: list('act'),
    scene: list('scene'),
    free: params.get('free') === '1',
    camp: readCamp(params.get('camp')),
    pets: params.get('pets') === '1',
    winter: params.get('winter') === '1',
  };
};

/** Returns the params with `changes` applied; under Saved every filter is dropped. */
export const writeParkFilters = (
  params: URLSearchParams,
  changes: Partial<ParkFilters>,
) => {
  const next = new URLSearchParams(params);
  const set = (key: string, value: string) =>
    value ? next.set(key, value) : next.delete(key);
  for (const key of Object.keys(LIST_RULES) as ListKey[]) {
    if (changes[key]) set(key, cleanList(key, changes[key]).join(','));
  }
  if (changes.q !== undefined) set('q', changes.q);
  if (changes.free !== undefined) set('free', changes.free ? '1' : '');
  if (changes.camp !== undefined) set('camp', changes.camp ?? '');
  if (changes.pets !== undefined) set('pets', changes.pets ? '1' : '');
  if (changes.winter !== undefined) set('winter', changes.winter ? '1' : '');
  if (isSaved(next)) FILTER_KEYS.forEach((key) => next.delete(key));
  return next;
};

export const listCap = (key: ListKey) => LIST_RULES[key].cap ?? Infinity;

export const labelOf = (
  choices: { value: string; label: string }[],
  value: string,
) => choices.find((choice) => choice.value === value)?.label ?? value;
