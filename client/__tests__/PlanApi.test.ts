import { PlanApi } from '../src/api/PlanApi';

const http = (data: unknown) => ({
  get: jest.fn().mockResolvedValue({ data: { success: true, data } }),
  post: jest.fn(),
});

describe('PlanApi', () => {
  test('searchPlaces sends the text and session token and returns the suggestions', async () => {
    const suggestions = [{ placeId: 'p1', label: 'Zion National Park' }];
    const stub = http({ suggestions });

    const result = await new PlanApi(stub).searchPlaces('zion', 't1');

    expect(stub.get).toHaveBeenCalledWith('/api/geocode', {
      params: { q: 'zion', sessionToken: 't1' },
    });
    expect(result).toEqual(suggestions);
  });

  test('resolvePlace sends the place id and session token and returns the place', async () => {
    const place = { placeId: 'p1', label: 'Zion', lat: 37.2, lon: -112.9 };
    const stub = http({ place });

    const result = await new PlanApi(stub).resolvePlace('p1', 't1');

    expect(stub.get).toHaveBeenCalledWith('/api/geocode/place', {
      params: { placeId: 'p1', sessionToken: 't1' },
    });
    expect(result).toEqual(place);
  });

  test('recentStarts returns the places from the recent starts endpoint', async () => {
    const places = [{ placeId: 'p1', label: 'Denver', lat: 39.7, lon: -105 }];
    const stub = http({ places });

    const result = await new PlanApi(stub).recentStarts();

    expect(stub.get).toHaveBeenCalledWith('/api/geocode/recent-starts');
    expect(result).toEqual(places);
  });
});
