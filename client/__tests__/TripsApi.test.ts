import { TripsApi } from '../src/api/TripsApi';

describe('TripsApi', () => {
  test('getTripRoute reads the live route of a saved trip', async () => {
    const route = { roundTrip: true, days: [], geometry: [] };
    const http = {
      get: jest
        .fn()
        .mockResolvedValue({ data: { success: true, data: { route } } }),
      post: jest.fn(),
      put: jest.fn(),
      patch: jest.fn(),
      delete: jest.fn(),
    };

    const result = await new TripsApi(http).getTripRoute('abc');

    expect(http.get).toHaveBeenCalledWith('/api/trips/abc/route');
    expect(result).toEqual(route);
  });

  test('deleteTrip and restoreTrip call the trip routes', async () => {
    const http = {
      get: jest.fn(),
      post: jest.fn().mockResolvedValue({ status: 200 }),
      put: jest.fn(),
      delete: jest.fn().mockResolvedValue({ status: 204 }),
    };
    const api = new TripsApi(http);

    await api.deleteTrip('abc');
    await api.restoreTrip('abc');

    expect(http.delete).toHaveBeenCalledWith('/api/trips/abc');
    expect(http.post).toHaveBeenCalledWith('/api/trips/abc/restore');
  });

  test('updateTrip sends the revision and returns the saved one', async () => {
    const put = jest.fn().mockResolvedValue({
      data: { success: true, data: { tripId: 'abc', revision: 5 } },
    });
    const api = new TripsApi({
      get: jest.fn(),
      post: jest.fn(),
      put,
      delete: jest.fn(),
    });

    const saved = await api.updateTrip('abc', { parkSelections: [] }, 4);

    expect(put).toHaveBeenCalledWith('/api/trips/abc', {
      parkSelections: [],
      revision: 4,
    });
    expect(saved).toEqual({ tripId: 'abc', revision: 5 });
  });
});
