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
      delete: jest.fn(),
    };

    const result = await new TripsApi(http).getTripRoute('abc');

    expect(http.get).toHaveBeenCalledWith('/api/trips/abc/route');
    expect(result).toEqual(route);
  });

  test('deleteTrip and restoreTrip call the trip routes', async () => {
    const http = {
      get: jest.fn(),
      post: jest.fn().mockResolvedValue({
        data: { success: true, data: { tripId: 'abc' } },
      }),
      put: jest.fn(),
      delete: jest.fn().mockResolvedValue({ status: 204 }),
    };
    const api = new TripsApi(http);

    await api.deleteTrip('abc');
    await api.restoreTrip('abc');

    expect(http.delete).toHaveBeenCalledWith('/api/trips/abc');
    expect(http.post).toHaveBeenCalledWith('/api/trips/abc/restore');
  });
});
