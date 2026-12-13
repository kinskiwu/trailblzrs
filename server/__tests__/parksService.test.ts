import { ParksService } from '../src/services/parksService.js';
import { UpstreamUnavailableError } from '../src/utils/httpErrors.js';
import { stubAxios, stubParkModel } from './support/stubs.js';

const serviceWith = (parkModel: ReturnType<typeof stubParkModel>) =>
  new ParksService(stubAxios().client, 'test-key', parkModel.model, () => 0);

describe('ParksService.getParks', () => {
  test('pages by most activities through an aggregation of the filtered parks', async () => {
    const stored = [{ parkId: 'p-zion', name: 'Zion National Park' }];
    const parkModel = stubParkModel(stored);

    const result = await serviceWith(parkModel).getParks({
      page: 3,
      limit: 2,
      state: 'ut',
      sort: 'activities',
    });

    expect(result).toEqual({ parks: stored, total: 1 });
    expect(parkModel.find).not.toHaveBeenCalled();
    const [pipeline] = parkModel.aggregate.mock.calls[0] as unknown as [
      object[],
    ];
    expect(pipeline[0]).toEqual({ $match: { states: 'UT' } });
    expect(pipeline).toEqual(
      expect.arrayContaining([
        { $sort: { activityCount: -1, name: 1, _id: 1 } },
        { $skip: 4 },
        { $limit: 2 },
      ]),
    );
  });

  test('pages by name through find', async () => {
    const parkModel = stubParkModel([{ parkId: 'p-arch' }]);

    await serviceWith(parkModel).getParks({ page: 1, limit: 6, sort: 'name' });

    expect(parkModel.aggregate).not.toHaveBeenCalled();
    expect(parkModel.find).toHaveBeenCalledWith({}, null, {
      sort: { name: 1 },
      skip: 0,
      limit: 6,
      lean: true,
    });
  });

  test('filters by name on membership in the upper-cased states list', async () => {
    const parkModel = stubParkModel([{ parkId: 'p-whho' }]);

    await serviceWith(parkModel).getParks({
      page: 1,
      limit: 6,
      state: 'dc',
      sort: 'name',
    });

    expect(parkModel.find).toHaveBeenCalledWith(
      { states: 'DC' },
      null,
      expect.anything(),
    );
    expect(parkModel.countDocuments).toHaveBeenCalledWith({ states: 'DC' });
  });

  test('fails closed by most activities when the catalog is empty', async () => {
    const service = serviceWith(stubParkModel());

    await expect(
      service.getParks({ page: 1, limit: 6, sort: 'activities' }),
    ).rejects.toBeInstanceOf(UpstreamUnavailableError);
  });
});

describe('ParksService.getParksByIds', () => {
  test('lets a model error through unchanged', async () => {
    const failure = new UpstreamUnavailableError('mongo is down');
    const parkModel = stubParkModel();
    parkModel.find.mockRejectedValue(failure);

    await expect(serviceWith(parkModel).getParksByIds(['a'])).rejects.toBe(
      failure,
    );
  });
});
