import { FavoritesApi } from '../src/api/FavoritesApi';

describe('FavoritesApi', () => {
  test('list reads the park ids', async () => {
    const http = {
      get: jest
        .fn()
        .mockResolvedValue({ data: { success: true, data: ['arches'] } }),
      put: jest.fn(),
      delete: jest.fn(),
    };

    await expect(new FavoritesApi(http).list()).resolves.toEqual(['arches']);
    expect(http.get).toHaveBeenCalledWith('/api/me/favorites');
  });

  test('add puts and remove deletes the encoded park id', async () => {
    const http = {
      get: jest.fn(),
      put: jest.fn().mockResolvedValue({ status: 204 }),
      delete: jest.fn().mockResolvedValue({ status: 204 }),
    };
    const api = new FavoritesApi(http);

    await api.add('a/b');
    await api.remove('a/b');

    expect(http.put).toHaveBeenCalledWith('/api/me/favorites/a%2Fb');
    expect(http.delete).toHaveBeenCalledWith('/api/me/favorites/a%2Fb');
  });
});
