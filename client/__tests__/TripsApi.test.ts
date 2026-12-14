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

  test('deleteTrip, restoreTrip and renameTrip call the trip routes', async () => {
    const http = {
      get: jest.fn(),
      post: jest.fn().mockResolvedValue({
        data: { success: true, data: { tripId: 'abc' } },
      }),
      put: jest.fn(),
      delete: jest.fn().mockResolvedValue({ status: 204 }),
      patch: jest.fn().mockResolvedValue({
        data: { success: true, data: { tripId: 'abc', revision: 5 } },
      }),
    };
    const api = new TripsApi(http);

    await api.deleteTrip('abc');
    await api.restoreTrip('abc');
    const renamed = await api.renameTrip('abc', 'Fall trip', 4);

    expect(http.delete).toHaveBeenCalledWith('/api/trips/abc');
    expect(http.post).toHaveBeenCalledWith('/api/trips/abc/restore');
    expect(http.patch).toHaveBeenCalledWith('/api/trips/abc', {
      name: 'Fall trip',
      revision: 4,
    });
    expect(renamed).toEqual({ tripId: 'abc', revision: 5 });
  });
});
