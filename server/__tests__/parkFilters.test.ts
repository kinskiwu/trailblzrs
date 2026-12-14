import { ValidationError } from '../src/errors.js';
import { toFacetPipeline, toParkMatch } from '../src/services/parkMatch.js';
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

describe('validateParkFilters', () => {
  test.each<[string, Record<string, unknown>, ParkFilters]>([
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
  ])('accepts %s', (_name, query, expected) => {
    expect(validateParkFilters(query)).toEqual(expected);
  });

  test.each<[string, Record<string, unknown>, string]>([
    ['an unknown state', { state: 'ZZ' }, 'UT'],
    ['an unknown type', { type: 'volcano' }, 'national-park'],
    ['an unknown scenery', { scene: 'swamp' }, 'coast'],
    [
      'more than 10 states',
      { state: 'AL,AK,AZ,AR,CA,CO,CT,DE,FL,GA,HI' },
      'at most 10',
    ],
    ['more than 8 activities', { act: 'a,b,c,d,e,f,g,h,i' }, 'at most 8'],
    [
      'more than 5 scenery groups',
      { scene: 'coast,lakes,rivers,mountains,canyons,forests' },
      'at most 5',
    ],
    ['a very long activity', { act: 'x'.repeat(81) }, 'act'],
    ['free other than 1', { free: '2' }, 'free'],
    ['a repeated param', { state: ['UT', 'AZ'] }, 'single value'],
    ['repeated text', { q: ['a', 'b'] }, 'single value'],
  ])('rejects %s and names the allowed values', (_name, query, fragment) => {
    expect(() => validateParkFilters(query)).toThrow(ValidationError);
    expect(() => validateParkFilters(query)).toThrow(fragment);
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

  test('leaves out only the ignored dimension', () => {
    const input = filters({
      state: ['UT'],
      type: ['national-park'],
      q: 'zion',
    });

    expect(toParkMatch(input, 'state')).toEqual({
      designationGroup: { $in: ['national-park'] },
      name: { $regex: 'zion', $options: 'i' },
    });
  });
});

describe('toFacetPipeline', () => {
  test('is one $facet whose dimensions each ignore only their own clause', () => {
    const input = filters({ state: ['UT'], type: ['national-park'] });

    const [{ $facet }] = toFacetPipeline(input) as unknown as [
      { $facet: Record<string, [{ $match: object }]> },
    ];

    expect(Object.keys($facet)).toEqual([
      'total',
      'type',
      'state',
      'act',
      'scene',
      'free',
    ]);
    expect($facet.total[0].$match).toEqual(toParkMatch(input));
    expect($facet.state[0].$match).toEqual(toParkMatch(input, 'state'));
    expect($facet.type[0].$match).toEqual(toParkMatch(input, 'type'));
  });
});
