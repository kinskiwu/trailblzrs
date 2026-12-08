import { ParksApi } from '../src/api/ParksApi';

const httpReturning = (data: unknown) => ({
  get: jest.fn().mockResolvedValue({ data }),
  post: jest.fn(),
  put: jest.fn(),
});

describe('ParksApi', () => {
  test('getParks sends the search text as q', async () => {
    const http = httpReturning({ success: true, data: { parks: [] } });

    await new ParksApi(http).getParks({ page: 2, state: 'UT', q: 'yose' });

    expect(http.get).toHaveBeenCalledWith('/api/parks', {
      params: { page: 2, state: 'UT', q: 'yose' },
    });
  });

  test('getPins reads a pin for every park matching the state and search', async () => {
    const pins = [{ parkId: 'zion', name: 'Zion', lat: 37.3, lon: -113 }];
    const http = httpReturning({ success: true, data: { pins } });

    const result = await new ParksApi(http).getPins({ state: 'UT', q: 'zi' });

    expect(http.get).toHaveBeenCalledWith('/api/parks/pins', {
      params: { state: 'UT', q: 'zi' },
    });
    expect(result).toEqual(pins);
  });

  test('getPins throws the server message on a failure envelope', async () => {
    const http = httpReturning({ success: false, message: 'NPS is down' });

    await expect(new ParksApi(http).getPins({})).rejects.toThrow('NPS is down');
  });
});
