import {
  readParkFilters,
  writeParkFilters,
  type ParkFilters,
} from '../src/lib/parkFilters';

const NONE: ParkFilters = {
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

const read = (search: string) => readParkFilters(new URLSearchParams(search));

const written = (search: string, changes: Partial<ParkFilters>) =>
  Object.fromEntries(
    writeParkFilters(new URLSearchParams(search), changes).entries(),
  );

describe('readParkFilters', () => {
  test.each<[string, string, Partial<ParkFilters>]>([
    ['no params', '', {}],
    ['states sorted', 'state=UT,AZ', { state: ['AZ', 'UT'] }],
    [
      'states deduped and upper-cased',
      'state=ut,UT,az',
      { state: ['AZ', 'UT'] },
    ],
    ['unknown states dropped', 'state=ZZ,UT', { state: ['UT'] }],
    [
      'unknown types dropped',
      'type=bogus,national-park',
      { type: ['national-park'] },
    ],
    [
      'scenery lower-cased, unknown dropped',
      'scene=Lakes,swamp',
      { scene: ['lakes'] },
    ],
    [
      'activities sorted and deduped',
      'act=Stargazing,Hiking,Hiking',
      { act: ['Hiking', 'Stargazing'] },
    ],
    [
      'a list cut to its cap',
      'state=AL,AK,AZ,AR,CA,CO,CT,DE,FL,GA,HI',
      { state: ['AK', 'AL', 'AR', 'AZ', 'CA', 'CO', 'CT', 'DE', 'FL', 'GA'] },
    ],
    [
      'an over-long activity dropped',
      `act=Hiking,${'x'.repeat(81)}`,
      { act: ['Hiking'] },
    ],
    ['free on', 'free=1', { free: true }],
    ['free ignored unless 1', 'free=yes', {}],
    [
      'camping, pets and winter',
      'camp=rv&pets=1&winter=1',
      { camp: 'rv', pets: true, winter: true },
    ],
    ['unknown camp and flags dropped', 'camp=tent&pets=yes&winter=0', {}],
    ['the search text as typed', 'q=zion ', { q: 'zion ' }],
    [
      'no filters under saved',
      'saved=1&state=UT&q=x&free=1&type=national-park',
      {},
    ],
  ])('reads %s', (_name, search, expected) => {
    expect(read(search)).toEqual({ ...NONE, ...expected });
  });
});

describe('writeParkFilters', () => {
  test.each<[string, string, Partial<ParkFilters>, Record<string, string>]>([
    [
      'sorted, deduped lists',
      '',
      { state: ['UT', 'AZ', 'UT'] },
      { state: 'AZ,UT' },
    ],
    [
      'an emptied list removes its param',
      'state=UT&sort=activities',
      { state: [] },
      { sort: 'activities' },
    ],
    [
      'unknown values dropped',
      '',
      { type: ['bogus'], scene: ['coast'] },
      { scene: 'coast' },
    ],
    ['free as 1, and off removes it', 'free=1', { free: false }, {}],
    ['free on', '', { free: true }, { free: '1' }],
    [
      'camp, pets and winter',
      '',
      { camp: 'any', pets: true, winter: true },
      { camp: 'any', pets: '1', winter: '1' },
    ],
    [
      'camp, pets and winter off',
      'camp=rv&pets=1&winter=1',
      { camp: null, pets: false, winter: false },
      {},
    ],
    ['empty text removes q', 'q=zion', { q: '' }, {}],
    [
      'other params untouched',
      'view=map&page=3',
      { act: ['Hiking'] },
      { view: 'map', page: '3', act: 'Hiking' },
    ],
    [
      'no filters under saved',
      'saved=1',
      { state: ['UT'], q: 'x' },
      { saved: '1' },
    ],
  ])('writes %s', (_name, search, changes, expected) => {
    expect(written(search, changes)).toEqual(expected);
  });
});
