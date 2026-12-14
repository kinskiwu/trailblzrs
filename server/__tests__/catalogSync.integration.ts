import { jest } from '@jest/globals';
import { UpstreamUnavailableError } from '../src/errors.js';
import { CatalogEnrichment } from '../src/services/catalogEnrichment.js';
import { syncCatalog } from '../src/services/catalogSync.js';
import { ParksCatalog } from '../src/services/parksCatalog.js';
import npsCampgrounds from './fixtures/npsCampgrounds.json' with { type: 'json' };
import npsParks from './fixtures/npsParks.json' with { type: 'json' };
import npsThingsToDo from './fixtures/npsThingsToDo.json' with { type: 'json' };
import { startParkDatabase } from './support/startParkDatabase.js';
import { stubNps } from './support/stubNps.js';

const KEY = 'secret-nps-key';
const BASE = 'https://developer.nps.gov/api/v1';
const NOW = Date.UTC(2026, 11, 13, 12);

const unknownDesignation = (parkCode: string) => ({
  ...npsParks.data[0],
  id: `p-${parkCode}`,
  parkCode,
  fullName: `${parkCode} Preserve Area`,
  designation: 'Mystery Designation',
});

const PARK_ROWS = [
  ...npsParks.data,
  unknownDesignation('mys1'),
  unknownDesignation('mys2'),
];

describe('syncCatalog', () => {
  let database: Awaited<ReturnType<typeof startParkDatabase>>;

  beforeAll(async () => {
    database = await startParkDatabase();
  });

  afterAll(() => database.stop());

  const run = (
    failures: {
      parks?: number;
      campgrounds?: number;
      thingsToDo?: number;
    } = {},
  ) => {
    const nps = stubNps({
      [`${BASE}/parks`]: {
        rows: PARK_ROWS,
        pageSize: 4,
        failAtStart: failures.parks,
      },
      [`${BASE}/campgrounds`]: {
        rows: npsCampgrounds.data,
        pageSize: 3,
        failAtStart: failures.campgrounds,
      },
      [`${BASE}/thingstodo`]: {
        rows: npsThingsToDo.data,
        pageSize: 8,
        failAtStart: failures.thingsToDo,
      },
    });
    const logger = { info: jest.fn(), warn: jest.fn() };
    const catalog = new ParksCatalog(
      nps.client,
      KEY,
      database.parkModel,
      () => NOW,
      logger,
    );
    const enrichment = new CatalogEnrichment(
      nps.client,
      KEY,
      database.parkModel,
      database.campgroundModel,
      () => NOW,
      logger,
    );
    const enrichmentSync = jest.spyOn(enrichment, 'sync');
    return {
      nps,
      logger,
      enrichmentSync,
      sync: () => syncCatalog({ catalog, enrichment, logger }),
    };
  };

  const park = (parkId: string) =>
    database.parkModel.findOne({ parkId }).lean();

  const enrichmentState = async () => ({
    campgrounds: await database.campgroundModel
      .find()
      .sort({ npsId: 1 })
      .lean(),
    parks: await database.parkModel
      .find({}, { camping: 1, pets: 1, winter: 1, enrichedAt: 1 })
      .sort({ parkId: 1 })
      .lean(),
  });

  test('gives parks camping, pets and winter data and stores campgrounds by park', async () => {
    await database.campgroundModel.create({
      npsId: 'dropped-by-nps',
      parkId: 'p-yose',
      syncedAt: new Date(NOW - 86_400_000),
    });
    const { sync, nps, logger } = run();

    await sync();

    const campgrounds = await database.campgroundModel
      .find()
      .sort({ npsId: 1 })
      .lean();
    expect(campgrounds.map(({ npsId, parkId }) => [npsId, parkId])).toEqual([
      ['camp-1', 'p-yose'],
      ['camp-2', 'p-yose'],
      ['camp-3', 'p-zion'],
      ['camp-4', 'p-arch'],
    ]);
    expect(campgrounds[0]).toMatchObject({
      name: 'Upper Pines Campground',
      lat: 37.7381,
      lon: -119.5668,
      sites: { total: 238 },
      reservationUrl: 'https://www.recreation.gov/camping/campgrounds/232447',
      syncedAt: new Date(NOW),
    });
    expect(await park('p-zion')).toMatchObject({
      camping: { campgrounds: 1, rvCapable: 1 },
      pets: { label: 'yes', entries: 5, permitted: 3 },
      winter: { share: 0.6, entries: 5 },
      enrichedAt: { campgrounds: new Date(NOW), thingsToDo: new Date(NOW) },
    });
    expect(await park('p-yose')).toMatchObject({
      camping: { campgrounds: 2, rvCapable: 1 },
      pets: { label: 'limited', entries: 5, permitted: 1 },
    });
    expect(await park('p-arch')).toMatchObject({
      camping: { campgrounds: 1, rvCapable: 1 },
      pets: { label: 'unknown', entries: 2 },
      winter: { share: 1, entries: 2 },
    });
    expect(await park('p-glac')).toMatchObject({
      camping: { campgrounds: 0, rvCapable: 0 },
      pets: { label: 'unknown', entries: 0, permitted: 0 },
      winter: { share: 0, entries: 0 },
    });
    expect(nps.get.mock.calls.map(([url]) => url.split('/').pop())).toEqual([
      'parks',
      'parks',
      'campgrounds',
      'campgrounds',
      'thingstodo',
      'thingstodo',
    ]);
    const mentions = logger.info.mock.calls.filter(([message]) =>
      String(message).includes('Mystery Designation'),
    );
    expect(mentions).toHaveLength(1);
  });

  test('a source that fails on page 2 writes nothing and deletes no campgrounds; a failed /parks skips enrichment', async () => {
    await database.campgroundModel.create({
      npsId: 'dropped-by-nps',
      parkId: 'p-yose',
      syncedAt: new Date(NOW - 86_400_000),
    });
    const before = await enrichmentState();
    const bothFail = run({ campgrounds: 3, thingsToDo: 8 });

    await bothFail.sync();

    expect(await enrichmentState()).toEqual(before);
    const warnings = JSON.stringify(bothFail.logger.warn.mock.calls);
    expect(warnings).toContain('campgrounds');
    expect(warnings).toContain('thingstodo');
    expect(warnings).not.toContain(KEY);

    const parkWrites = jest.spyOn(database.parkModel, 'bulkWrite');
    parkWrites.mockClear();
    const parksFail = run({ parks: 4 });
    const failure = await parksFail.sync().catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(UpstreamUnavailableError);
    expect(JSON.stringify(failure)).not.toContain(KEY);
    expect((failure as Error).message).not.toContain(KEY);
    expect(parksFail.enrichmentSync).not.toHaveBeenCalled();
    expect(parkWrites).not.toHaveBeenCalled();
    expect(
      parksFail.nps.get.mock.calls.map(([url]) => url.split('/').pop()),
    ).toEqual(['parks', 'parks']);
  });
});
