import type { SessionUser } from '../auth.js';
import type { Trip } from '../models/tripModel.js';
import type { ParksService } from '../services/parksService.js';
import { findCoverImages } from '../services/tripCover.js';

const UNOWNED = { ownerId: null };
const KEEP_UPDATED_AT = { timestamps: false };

export interface TripOwnerAssignmentDeps {
  tripModel: Pick<typeof Trip, 'find' | 'updateOne'>;
  parksService: Pick<ParksService, 'getParksByIds'>;
}

/** Gives every trip without an owner to `owner`; returns how many it found. */
export const assignTripOwner = async (
  { tripModel, parksService }: TripOwnerAssignmentDeps,
  owner: SessionUser,
): Promise<number> => {
  const trips = (await tripModel
    .find(UNOWNED, 'tripId tripDetails.parkDetails.parkId')
    .lean()) as unknown as {
    tripId: string;
    tripDetails: { parkDetails: { parkId?: string }[] }[];
  }[];
  const coverImages = await findCoverImages(
    parksService,
    trips.map(({ tripDetails }) => tripDetails),
  );

  for (const [index, { tripId }] of trips.entries()) {
    const coverImage = coverImages[index];
    await tripModel.updateOne(
      { tripId, ...UNOWNED },
      {
        $set: {
          ownerId: owner.userId,
          ownerName: owner.name,
          ...(coverImage && { coverImage }),
        },
      },
      KEEP_UPDATED_AT,
    );
  }
  return trips.length;
};
