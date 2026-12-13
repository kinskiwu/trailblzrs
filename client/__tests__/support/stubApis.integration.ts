import { newQueryClient, stubApis } from './stubApis';

describe('stubApis', () => {
  test('replaces the named methods and keeps every other method stubbed', async () => {
    const getTrip = jest.fn().mockResolvedValue({ tripId: 't1' });

    const apis = stubApis({ trips: { getTrip } });

    await expect(apis.trips.getTrip('t1')).resolves.toEqual({ tripId: 't1' });
    expect(getTrip).toHaveBeenCalledWith('t1');
    expect(jest.isMockFunction(apis.trips.listTrips)).toBe(true);
    expect(jest.isMockFunction(apis.plan.searchPlaces)).toBe(true);
    await expect(apis.favorites.list()).resolves.toEqual([]);
  });

  test('gives each call its own stubs', () => {
    expect(stubApis().auth.signIn).not.toBe(stubApis().auth.signIn);
  });
});

describe('newQueryClient', () => {
  test('does not retry failed queries', () => {
    expect(newQueryClient().getDefaultOptions().queries?.retry).toBe(false);
  });
});
