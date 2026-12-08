import type { Favorite } from '../models/favoriteSchema.js';

export class FavoritesService {
  constructor(
    private favoriteModel: Pick<
      typeof Favorite,
      'find' | 'updateOne' | 'deleteOne'
    >,
  ) {}

  async list(userId: string): Promise<string[]> {
    const favorites = await this.favoriteModel
      .find({ userId })
      .sort({ createdAt: 1, _id: 1 })
      .lean();
    return favorites.map((favorite) => favorite.parkId);
  }

  async add(userId: string, parkId: string): Promise<void> {
    await this.favoriteModel.updateOne(
      { userId, parkId },
      { $setOnInsert: { userId, parkId } },
      { upsert: true },
    );
  }

  async remove(userId: string, parkId: string): Promise<void> {
    await this.favoriteModel.deleteOne({ userId, parkId });
  }
}
