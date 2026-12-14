import { ValidationError } from '../src/errors.js';
import { toParkMatch } from '../src/services/parkMatch.js';
import type { ParkFilters } from '../src/types.js';
import { validateParkFilters } from '../src/validation/parks.js';

const NO_FILTERS: ParkFilters = {
  state: [],
  type: [],
  act: [],
  scene: [],
  free: false,
};

const filters = (changes: Partial<ParkFilters>): ParkFilters => ({
  ...NO_FILTERS,
  ...changes,
});

type Query = Record<string, unknown>;
type Outcome = ParkFilters | { rejectedWith: string };

describe('validateParkFilters', () => {
  test.each<[string, Query, Outcome]>([
    ['no params', {}, NO_FILTERS],
    ['an old single-state link', { state: 'UT' }, filters({ state: ['UT'] })],
    [
      'lower case',
      { state: 'ut', type: 'National-Park' },
      filters({ state: ['UT'], type: ['national-park'] }),
    ],
    [
      'a comma list, sorted and deduped',
      { state: ' UT, az ,ut,' },
      filters({ state: ['AZ', 'UT'] }),
    ],
    [
      'activities as given',
      { act: 'Stargazing,Hiking' },
      filters({ act: ['Hiking', 'Stargazing'] }),
    ],
    [
      'scenery and free',
      { scene: 'lakes,coast', free: '1' },
      filters({ scene: ['coast', 'lakes'], free: true }),
    ],
    ['trimmed text', { q: ' yose ' }, filters({ q: 'yose' })],
    ['blank text', { q: '  ' }, NO_FILTERS],
    ['an unknown state', { state: 'ZZ' }, { rejectedWith: 'UT' }],
    ['an unknown type', { type: 'volcano' }, { rejectedWith: 'national-park' }],
    ['an unknown scenery', { scene: 'swamp' }, { rejectedWith: 'coast' }],
    [
      'more than 10 states',
      { state: 'AL,AK,AZ,AR,CA,CO,CT,DE,FL,GA,HI' },
      { rejectedWith: 'at most 10' },
    ],
    [
      'more than 8 activities',
      { act: 'a,b,c,d,e,f,g,h,i' },
      { rejectedWith: 'at most 8' },
    ],
    [
      'more than 5 scenery groups',
      { scene: 'coast,lakes,rivers,mountains,canyons,forests' },
      { rejectedWith: 'at most 5' },
    ],
    ['a very long activity', { act: 'x'.repeat(81) }, { rejectedWith: 'act' }],
    ['free other than 1', { free: '2' }, { rejectedWith: 'free' }],
    [
      'a repeated param',
      { state: ['UT', 'AZ'] },
      { rejectedWith: 'single value' },
    ],
    ['repeated text', { q: ['a', 'b'] }, { rejectedWith: 'single value' }],
  ])('%s', (_name, query, outcome) => {
    if ('rejectedWith' in outcome) {
      expect(() => validateParkFilters(query)).toThrow(ValidationError);
      expect(() => validateParkFilters(query)).toThrow(outcome.rejectedWith);
    } else {
      expect(validateParkFilters(query)).toEqual(outcome);
    }
  });
});

describe('toParkMatch', () => {
  test.each<[string, ParkFilters, object]>([
    ['no filters', NO_FILTERS, {}],
    [
      'states',
      filters({ state: ['AZ', 'UT'] }),
      { states: { $in: ['AZ', 'UT'] } },
    ],
    [
      'types',
      filters({ type: ['national-park'] }),
      { designationGroup: { $in: ['national-park'] } },
    ],
    [
      'activities needing all',
      filters({ act: ['Hiking', 'Stargazing'] }),
      { activities: { $all: ['Hiking', 'Stargazing'] } },
    ],
    ['no entrance fee', filters({ free: true }), { entranceFeeMin: 0 }],
    [
      'scenery as its topics',
      filters({ scene: ['lakes'] }),
      { topics: { $in: ['Lakes'] } },
    ],
    [
      'a name with regex characters',
      filters({ q: "St. Mary's (" }),
      { name: { $regex: "St\\. Mary's \\(", $options: 'i' } },
    ],
  ])('turns %s into a match', (_name, input, expected) => {
    expect(toParkMatch(input)).toEqual(expected);
  });
});
