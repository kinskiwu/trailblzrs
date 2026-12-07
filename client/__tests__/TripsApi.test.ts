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
    };

    const result = await new TripsApi(http).getTripRoute('abc');

    expect(http.get).toHaveBeenCalledWith('/api/trips/abc/route');
    expect(result).toEqual(route);
  });
});
