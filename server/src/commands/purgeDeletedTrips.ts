import type { Trip } from '../models/tripModel.js';
import { retentionCutoff } from '../services/tripLifecycle.js';

export interface PurgeDeletedTripsDeps {
  tripModel: Pick<typeof Trip, 'deleteMany'>;
}

/** Clears trips deleted past retention, for when the TTL index is missing; returns how many. */
export const purgeDeletedTrips = async (
  { tripModel }: PurgeDeletedTripsDeps,
  now: number,
): Promise<number> => {
  const { deletedCount } = await tripModel.deleteMany({
    deletedAt: { $lt: retentionCutoff(now) },
  });
  return deletedCount;
};
