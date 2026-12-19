import { UpstreamUnavailableError } from '../src/errors.js';
import type { ParkFilters } from '../src/types.js';
import { startParkDatabase } from './support/startParkDatabase.js';
import { stubParkModel } from './support/stubs.js';
import { ParksService } from '../src/services/parksService.js';
import { stubAxios } from './support/stubs.js';

const NO_FILTERS: ParkFilters = {
  state: [],
  type: [],
  act: [],
  scene: [],
  free: false,
  camp: null,
  pets: false,
  winter: false,
};
const names = (parks: { name?: string | null }[]) =>
  parks.map(({ name }) => name);

describe('ParksService on a loaded catalog', () => {
  let database: Awaited<ReturnType<typeof startParkDatabase>>;

  beforeAll(async () => {
    database = await startParkDatabase();
    await database.syncFixture();
  });

  afterAll(() => database.stop());

  test('pages the filtered parks by name', async () => {
    const { parks, total } = await database.service.getParks(
      { ...NO_FILTERS, state: ['UT'] },
      { page: 1, limit: 2, sort: 'name' },
    );

    expect(total).toBe(3);
    expect(names(parks)).toEqual([
      'Arches National Park',
      'Coordinates Missing Site',
    ]);
  });

  test('pages the filtered parks by most activities', async () => {
    const { parks, total } = await database.service.getParks(
      { ...NO_FILTERS, state: ['UT'] },
      { page: 1, limit: 2, sort: 'activities' },
    );

    expect(total).toBe(3);
    expect(names(parks)).toEqual([
      'Zion National Park',
      'Arches National Park',
    ]);
  });

  test('counts each option under the other filters, and activities under every filter', async () => {
    const { total, options } = await database.service.getFilterOptions({
      ...NO_FILTERS,
      state: ['UT'],
      act: ['Stargazing'],
    });

    const count = (dimension: 'state' | 'act', value: string) =>
      options[dimension].find((option) => option.value === value)?.count;
    expect(total).toBe(2);
    expect(count('state', 'UT')).toBe(2);
    expect(count('state', 'MT')).toBe(0);
    expect(count('act', 'Hiking')).toBe(2);
    expect(count('act', 'Camping')).toBe(1);
    expect(options.free[0]).toMatchObject({ value: '1', count: 0 });
  });
});

describe('ParksService on an empty catalog', () => {
  let database: Awaited<ReturnType<typeof startParkDatabase>>;

  beforeAll(async () => {
    database = await startParkDatabase();
  });

  afterAll(() => database.stop());

  test.each([
    [
      'getParks',
      (service: ParksService) =>
        service.getParks(NO_FILTERS, { page: 1, limit: 6, sort: 'activities' }),
    ],
    ['getPins', (service: ParksService) => service.getPins(NO_FILTERS)],
    [
      'getFilterOptions',
      (service: ParksService) => service.getFilterOptions(NO_FILTERS),
    ],
  ])(
    '%s fails closed instead of answering an empty list',
    async (_name, call) => {
      await expect(call(database.service)).rejects.toBeInstanceOf(
        UpstreamUnavailableError,
      );
    },
  );
});

describe('ParksService.getParksByIds', () => {
  test('lets a model error through unchanged', async () => {
    const failure = new UpstreamUnavailableError('mongo is down');
    const parkModel = stubParkModel();
    parkModel.find.mockRejectedValue(failure);
    const service = new ParksService(
      stubAxios().client,
      'test-key',
      parkModel.model,
      () => 0,
    );

    await expect(service.getParksByIds(['a'])).rejects.toBe(failure);
  });
});

describe('ParksService.getParkImages', () => {
  test('reads only the id and image of each park, as plain objects', async () => {
    const parkModel = stubParkModel();
    parkModel.find.mockResolvedValue([{ parkId: 'a', image: 'a.jpg' }]);
    const service = new ParksService(
      stubAxios().client,
      'test-key',
      parkModel.model,
      () => 0,
    );

    const images = await service.getParkImages(['a']);

    expect(images).toEqual([{ parkId: 'a', image: 'a.jpg' }]);
    expect(parkModel.find).toHaveBeenCalledWith(
      { parkId: { $in: ['a'] } },
      { parkId: 1, image: 1 },
      { lean: true },
    );
  });
});
