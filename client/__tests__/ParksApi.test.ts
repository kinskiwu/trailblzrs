import { ParksApi } from '../src/api/ParksApi';
import { NO_PARK_FILTERS } from '../src/lib/parkFilters';

const httpReturning = (data: unknown) => ({
  get: jest.fn().mockResolvedValue({ data }),
});

describe('ParksApi', () => {
  test('getParks asks for a sorted page of the search and counts the pages', async () => {
    const parks = [{ parkId: 'yose', name: 'Yosemite' }];
    const http = httpReturning({ success: true, data: { parks, total: 25 } });

    const result = await new ParksApi(http).getParks({
      ...NO_PARK_FILTERS,
      page: 2,
      state: ['AZ', 'UT'],
      type: ['national-park'],
      free: true,
      camp: 'rv',
      pets: true,
      winter: true,
      q: 'yose',
      sort: 'activities',
    });

    expect(http.get).toHaveBeenCalledWith('/api/parks', {
      params: {
        page: 2,
        limit: 24,
        sort: 'activities',
        q: 'yose',
        state: 'AZ,UT',
        type: 'national-park',
        act: undefined,
        scene: undefined,
        free: 1,
        camp: 'rv',
        pets: 1,
        winter: 1,
      },
    });
    expect(result).toEqual({ parks, pageCount: 2, total: 25 });
  });

  test('getParks sends the rounded location only with the nearest sort', async () => {
    const http = httpReturning({
      success: true,
      data: { parks: [], total: 0 },
    });
    const api = new ParksApi(http);
    const query = { ...NO_PARK_FILTERS, page: 1 };

    await api.getParks({
      ...query,
      sort: 'nearest',
      near: { lat: 38.66, lon: -109.57 },
    });
    await api.getParks({ ...query, sort: 'name' });

    expect(http.get).toHaveBeenNthCalledWith(1, '/api/parks', {
      params: expect.objectContaining({
        sort: 'nearest',
        lat: 38.66,
        lon: -109.57,
      }),
    });
    expect(http.get.mock.calls[1][1].params).toEqual(
      expect.objectContaining({ lat: undefined, lon: undefined }),
    );
  });

  test('getPins reads a pin for every park matching the state and search', async () => {
    const pins = [{ parkId: 'zion', name: 'Zion', lat: 37.3, lon: -113 }];
    const http = httpReturning({ success: true, data: { pins } });

    const result = await new ParksApi(http).getPins({
      ...NO_PARK_FILTERS,
      state: ['UT'],
      q: 'zi',
    });

    expect(http.get).toHaveBeenCalledWith('/api/parks/pins', {
      params: expect.objectContaining({ state: 'UT', q: 'zi' }),
    });
    expect(result).toEqual(pins);
  });

  test('getFilterOptions sends the same filters and returns the counts', async () => {
    const counts = {
      total: 2,
      options: {
        type: [],
        state: [],
        act: [],
        scene: [],
        free: [],
        camp: [],
        pets: [],
        winter: [],
      },
    };
    const http = httpReturning({ success: true, data: counts });

    const result = await new ParksApi(http).getFilterOptions({
      ...NO_PARK_FILTERS,
      act: ['Hiking', 'Stargazing'],
    });

    expect(http.get).toHaveBeenCalledWith('/api/parks/filters', {
      params: expect.objectContaining({ act: 'Hiking,Stargazing' }),
    });
    expect(result).toEqual(counts);
  });

  test('getPins throws the server message on a failure envelope', async () => {
    const http = httpReturning({ success: false, message: 'NPS is down' });

    await expect(new ParksApi(http).getPins(NO_PARK_FILTERS)).rejects.toThrow(
      'NPS is down',
    );
  });

  test('getFacilities reads the park facilities and throws the server message on a failure envelope', async () => {
    const facilities = {
      restrooms: [{ id: 'r1', name: 'Valley Restroom' }],
      visitorCenters: [
        { id: 'v1', name: 'Visitor Center', lat: 37.7, lon: -119.6 },
      ],
      checkedAt: '2026-12-13T00:00:00.000Z',
      stale: false,
    };
    const http = httpReturning({ success: true, data: facilities });

    const result = await new ParksApi(http).getFacilities('yose');

    expect(http.get).toHaveBeenCalledWith('/api/parks/yose/facilities');
    expect(result).toEqual(facilities);
    await expect(
      new ParksApi(
        httpReturning({
          success: false,
          message: 'Park facilities are unavailable',
        }),
      ).getFacilities('yose'),
    ).rejects.toThrow('Park facilities are unavailable');
  });
});
