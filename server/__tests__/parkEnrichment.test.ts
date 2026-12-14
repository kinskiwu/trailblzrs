import { UpstreamUnavailableError } from '../src/errors.js';
import { fetchNpsPages } from '../src/services/npsPages.js';
import {
  campingByPark,
  petLabel,
  petsByPark,
  petsOf,
  toCampground,
  winterByPark,
  winterOf,
} from '../src/services/parkEnrichment.js';
import { stubNps } from './support/stubNps.js';

const URL = 'https://developer.nps.gov/api/v1/campgrounds';
const KEY = 'secret-nps-key';

const camp = (parkCode: string, rvAllowed: string, rvOnly = '0') => ({
  id: `camp-${parkCode}-${rvAllowed}-${rvOnly}`,
  parkCode,
  name: 'Pines Campground',
  latitude: '37.5',
  longitude: '-119.5',
  reservationUrl: 'https://www.recreation.gov/camping/campgrounds/1',
  amenities: { toilets: ['Flush Toilets'], showers: ['None'] },
  campsites: { totalSites: '12', rvOnly },
  accessibility: { rvAllowed },
});

const thing = (parkCodes: string[], pets: boolean, season: string[] = []) => ({
  id: 'thing',
  relatedParks: parkCodes.map((parkCode) => ({ parkCode })),
  arePetsPermitted: String(pets),
  season,
});

const pagesOf = async (
  rows: unknown[],
  pageSize: number,
  failAtStart?: number,
) => {
  const nps = stubNps({ [URL]: { rows, pageSize, failAtStart } });
  const pages: unknown[][] = [];
  await fetchNpsPages(nps.client, KEY, URL, { limit: 500 }, (page) => {
    pages.push(page);
  });
  return { nps, pages };
};

describe('park enrichment reducers and NPS paging', () => {
  test.each<[string, () => unknown, unknown]>([
    [
      '4 entries, all permitted, is unknown',
      () => petLabel({ entries: 4, permitted: 4 }),
      'unknown',
    ],
    [
      '5 entries, 0.4 permitted, is limited',
      () => petLabel({ entries: 5, permitted: 2 }),
      'limited',
    ],
    [
      '5 entries, 0.6 permitted, is yes',
      () => petLabel({ entries: 5, permitted: 3 }),
      'yes',
    ],
    [
      'a 0.49 share is limited',
      () => petLabel({ entries: 100, permitted: 49 }),
      'limited',
    ],
    [
      'a 0.5 share is yes',
      () => petLabel({ entries: 100, permitted: 50 }),
      'yes',
    ],
    [
      'a park with no entries reads unknown',
      () => petsOf(undefined),
      { label: 'unknown', entries: 0, permitted: 0 },
    ],
    [
      'a park with no entries has no winter share',
      () => winterOf(undefined),
      { share: 0, entries: 0 },
    ],
    [
      'pets count once per related park, and skip entries with none',
      () =>
        petsByPark([
          thing(['a', 'b', 'a'], true),
          thing(['b'], false),
          thing([], true),
        ]),
      new Map([
        ['a', { entries: 1, permitted: 1 }],
        ['b', { entries: 2, permitted: 1 }],
      ]),
    ],
    [
      'winter share counts entries open in winter, and none for an empty season',
      () => {
        const counts = winterByPark([
          thing(['a'], true, ['Winter', 'Summer']),
          thing(['a'], true, ['Summer']),
          thing(['a'], true),
        ]);
        return winterOf(counts.get('a'));
      },
      { share: 1 / 3, entries: 3 },
    ],
    [
      'camping counts RV-capable by the NPS flag or by RV-only sites, across pages',
      () => {
        const counts = campingByPark([camp('a', '1'), camp('a', '0')]);
        return campingByPark([camp('a', '0', '2'), camp('b', '0')], counts);
      },
      new Map([
        ['a', { campgrounds: 3, rvCapable: 2 }],
        ['b', { campgrounds: 1, rvCapable: 0 }],
      ]),
    ],
    [
      'a campground maps to its park id and numbers',
      () => toCampground(camp('a', '1'), new Map([['a', 'p-a']]), new Date(0)),
      {
        npsId: 'camp-a-1-0',
        parkId: 'p-a',
        parkCode: 'a',
        name: 'Pines Campground',
        lat: 37.5,
        lon: -119.5,
        sites: expect.objectContaining({ total: 12, rvOnly: 0 }),
        amenities: expect.objectContaining({ toilets: ['Flush Toilets'] }),
        reservationUrl: 'https://www.recreation.gov/camping/campgrounds/1',
        syncedAt: new Date(0),
      },
    ],
    [
      'a campground of an unknown park is skipped',
      () => toCampground(camp('x', '1'), new Map(), new Date(0)),
      undefined,
    ],
    [
      'paging walks start to total and keeps the key in the header only',
      async () => {
        const { nps, pages } = await pagesOf([1, 2, 3, 4, 5], 2);
        const calls = nps.get.mock.calls.map(([, config]) => config);
        return {
          pages,
          starts: calls.map((config) => config?.params?.start),
          keyInParams: JSON.stringify(
            calls.map((config) => config?.params),
          ).includes(KEY),
          keyInHeader: calls.every(
            (config) => config?.headers?.['X-Api-Key'] === KEY,
          ),
        };
      },
      {
        pages: [[1, 2], [3, 4], [5]],
        starts: [0, 2, 4],
        keyInParams: false,
        keyInHeader: true,
      },
    ],
    [
      'paging an empty source calls onPage once with no rows',
      async () => (await pagesOf([], 2)).pages,
      [[]],
    ],
    [
      'a short page before total is a failure',
      async () => {
        const nps = stubNps({ [URL]: { rows: [1, 2, 3], pageSize: 2 } });
        nps.get.mockResolvedValueOnce({
          data: { total: '5', start: '0', data: [1, 2] },
        });
        nps.get.mockResolvedValueOnce({
          data: { total: '5', start: '2', data: [] },
        });
        return fetchNpsPages(nps.client, KEY, URL, {}, () => {}).catch(
          (error: unknown) => error,
        );
      },
      expect.any(UpstreamUnavailableError),
    ],
    [
      'a failed request throws an error without the key',
      async () => {
        const error = await pagesOf([1, 2, 3], 2, 2).catch((e: unknown) => e);
        return [
          error instanceof UpstreamUnavailableError,
          JSON.stringify(error),
          (error as Error).message,
        ]
          .join('|')
          .includes(KEY);
      },
      false,
    ],
  ])('%s', async (_name, run, expected) => {
    expect(await run()).toEqual(expected);
  });
});
