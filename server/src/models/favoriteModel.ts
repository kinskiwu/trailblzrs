import mongoose from 'mongoose';

const { Schema } = mongoose;

export const favoriteSchema = new Schema(
  {
    userId: { type: String, required: true },
    parkId: { type: String, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

favoriteSchema.index({ userId: 1, parkId: 1 }, { unique: true });

export const Favorite = mongoose.model('Favorite', favoriteSchema);
