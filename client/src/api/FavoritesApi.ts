import axios from 'axios';
import type { ApiResponse } from '../types';

const favoritePath = (parkId: string) =>
  `/api/me/favorites/${encodeURIComponent(parkId)}`;

export class FavoritesApi {
  constructor(
    private http: Pick<typeof axios, 'get' | 'put' | 'delete'> = axios,
  ) {}

  async list(): Promise<string[]> {
    const { data } =
      await this.http.get<ApiResponse<string[]>>('/api/me/favorites');
    if (!data.success) throw new Error(data.message);
    return data.data;
  }

  async add(parkId: string): Promise<void> {
    await this.http.put(favoritePath(parkId));
  }

  async remove(parkId: string): Promise<void> {
    await this.http.delete(favoritePath(parkId));
  }
}
