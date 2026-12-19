import type { SessionUser } from '../auth.js';
import type { Trip, TripDetails } from '../models/tripModel.js';
import type {
  Trip as StoredTrip,
  TripDay,
  TripLabels,
  TripSaveExtras,
  TripSummary,
  TripView,
  VehicleSettings,
} from '../types.js';
import {
  ForbiddenError,
  GoneError,
  NotFoundError,
  PreconditionFailedError,
} from '../errors.js';
import {
  lifecycleOf,
  retentionCutoff,
  TRIP_RETENTION_MS,
} from './tripLifecycle.js';
import { v4 as uuidv4 } from 'uuid';

const EXTRA_KEYS = [
  'route',
  'vehicle',
  'feesAndTolls',
  'name',
  'coverImage',
] as const;

const SUMMARY_FIELDS =
  'tripId tripDetails.date tripDetails.parkDetails.parkId route.days.date updatedAt name coverImage vehicle.label';

const VIEW_FIELDS =
  'tripId tripDetails route vehicle feesAndTolls name coverImage ownerId ownerName createdAt updatedAt deletedAt revision';

const OWNER_AND_LIFECYCLE_FIELDS = 'ownerId deletedAt';

const KEEP_UPDATED_AT = { timestamps: false };

interface TripSummaryRow extends TripLabels {
  tripId: string;
  updatedAt: Date;
  tripDetails: { date?: string; parkDetails: { parkId?: string }[] }[];
  route?: { days: { date?: string }[] };
  vehicle?: Pick<VehicleSettings, 'label'>;
}

interface TripRow extends StoredTrip, TripLabels {
  ownerId?: string;
  ownerName?: string;
  deletedAt?: Date | null;
  revision?: number;
}

// Trips saved before revisions existed have no stored field and count as revision 0.
const revisionFilter = (revision: number) => ({
  revision: revision === 0 ? { $in: [0, null] } : revision,
});

const NEXT_REVISION = { $inc: { revision: 1 } };

const datedParkDays = (tripDetails: TripSummaryRow['tripDetails']) =>
  tripDetails
    .flatMap(({ date, parkDetails }) =>
      date
        ? [{ date, parkIds: parkDetails.flatMap(({ parkId }) => parkId || []) }]
        : [],
    )
    .sort((a, b) => a.date.localeCompare(b.date));

const summarizeTrip = ({
  tripId,
  updatedAt,
  tripDetails,
  route,
  name,
  coverImage,
  vehicle,
}: TripSummaryRow): TripSummary => {
  const dates = [...tripDetails, ...(route?.days ?? [])]
    .flatMap(({ date }) => date || [])
    .sort();
  return {
    tripId,
    startDate: dates[0] ?? '',
    endDate: dates.at(-1) ?? '',
    parkCount: tripDetails.reduce(
      (count, day) => count + day.parkDetails.length,
      0,
    ),
    updatedAt: updatedAt.toISOString(),
    parkIds: tripDetails.flatMap(({ parkDetails }) =>
      parkDetails.flatMap(({ parkId }) => parkId || []),
    ),
    days: datedParkDays(tripDetails),
    name,
    coverImage,
    vehicleLabel: vehicle?.label,
  };
};

const unsetOmittedExtras = (extras: TripSaveExtras) => {
  const omitted = EXTRA_KEYS.filter((key) => extras[key] === undefined);
  return omitted.length
    ? { $unset: Object.fromEntries(omitted.map((key) => [key, ''])) }
    : {};
};

const RECENT_TRIPS_SCANNED = 50;

export class TripsService {
  constructor(
    private tripModel: Pick<
      typeof Trip,
      'findOneAndUpdate' | 'find' | 'findOne'
    >,
    private now: () => number,
  ) {}

  async createTrip(
    owner: SessionUser,
    tripDetails: TripDetails,
    extras: TripSaveExtras = {},
    tripId = uuidv4(),
  ) {
    const trip = await this.tripModel.findOneAndUpdate(
      { tripId },
      {
        tripId,
        tripDetails,
        ownerId: owner.userId,
        ownerName: owner.name,
        ...extras,
      },
      { new: true, upsert: true },
    );
    return { tripId: trip.tripId };
  }

  /**
   * Replaces a trip the user owns at the given revision; an optional field that is not given is cleared
   * @throws NotFoundError when no trip has that ID, or it is purged
   * @throws GoneError when the trip is deleted
   * @throws ForbiddenError when the user does not own the trip
   * @throws PreconditionFailedError when the trip changed since the given revision
   */
  async updateTrip(
    owner: SessionUser,
    tripId: string,
    revision: number,
    tripDetails: TripDay[],
    extras: TripSaveExtras = {},
  ) {
    return this.writeOwnedTrip(owner, tripId, revision, {
      $set: { tripDetails, ownerName: owner.name, ...extras },
      ...unsetOmittedExtras(extras),
    });
  }

  /**
   * Renames a trip the user owns at the given revision; a blank name clears it
   * @throws the same errors as updateTrip
   */
  async renameTrip(
    owner: SessionUser,
    tripId: string,
    revision: number,
    name: string | undefined,
  ) {
    return this.writeOwnedTrip(
      owner,
      tripId,
      revision,
      name ? { $set: { name } } : { $unset: { name: '' } },
    );
  }

  private async writeOwnedTrip(
    owner: SessionUser,
    tripId: string,
    revision: number,
    change: object,
  ) {
    const trip = await this.tripModel.findOneAndUpdate(
      {
        tripId,
        ownerId: owner.userId,
        deletedAt: null,
        ...revisionFilter(revision),
      },
      { ...change, ...NEXT_REVISION },
      { new: true },
    );
    if (trip) return { tripId: trip.tripId, revision: trip.revision as number };
    throw await this.whyWriteRefused(owner, tripId);
  }

  private async whyWriteRefused(owner: SessionUser, tripId: string) {
    const existing = await this.findLiveOrDeleted(tripId);
    if (!existing) return new NotFoundError('Trip');
    if (existing.lifecycle === 'deleted') {
      return new GoneError('Trip was deleted');
    }
    return existing.ownerId === owner.userId
      ? new PreconditionFailedError('Trip changed on another device')
      : new ForbiddenError();
  }

  /**
   * Soft-deletes a trip the user owns; deleting a deleted trip succeeds
   * @throws NotFoundError when the trip is missing or purged
   * @throws ForbiddenError when the user does not own the trip
   */
  async deleteTrip(owner: SessionUser, tripId: string): Promise<void> {
    const deleted = await this.tripModel.findOneAndUpdate(
      { tripId, ownerId: owner.userId, deletedAt: null },
      { $set: { deletedAt: new Date(this.now()) } },
      KEEP_UPDATED_AT,
    );
    if (!deleted) await this.requireOwnedTrip(owner, tripId);
  }

  /**
   * Brings back a deleted trip the user owns; restoring a live trip succeeds
   * @throws NotFoundError when the trip is missing or purged
   * @throws ForbiddenError when the user does not own the trip
   */
  async restoreTrip(owner: SessionUser, tripId: string): Promise<void> {
    const restored = await this.tripModel.findOneAndUpdate(
      {
        tripId,
        ownerId: owner.userId,
        deletedAt: { $gte: retentionCutoff(this.now()) },
      },
      { $unset: { deletedAt: '' } },
      KEEP_UPDATED_AT,
    );
    if (!restored) await this.requireOwnedTrip(owner, tripId);
  }

  private async requireOwnedTrip(owner: SessionUser, tripId: string) {
    const existing = await this.findLiveOrDeleted(tripId);
    if (!existing) throw new NotFoundError('Trip');
    if (existing.ownerId !== owner.userId) throw new ForbiddenError();
  }

  private async findLiveOrDeleted(tripId: string) {
    const found = (await this.tripModel.findOne(
      { tripId },
      OWNER_AND_LIFECYCLE_FIELDS,
    )) as TripRow | null;
    if (!found) return null;
    const lifecycle = lifecycleOf(found, this.now(), TRIP_RETENTION_MS);
    return lifecycle === 'purged'
      ? null
      : { ownerId: found.ownerId, lifecycle };
  }

  async listTrips(ownerId: string, limit: number): Promise<TripSummary[]> {
    const rows = await this.tripModel
      .find({ ownerId, deletedAt: null }, SUMMARY_FIELDS)
      .sort({ updatedAt: -1 })
      .limit(limit)
      .lean();
    return (rows as unknown as TripSummaryRow[]).map(summarizeTrip);
  }

  async recentStartPlaceIds(ownerId: string, limit: number): Promise<string[]> {
    const rows = await this.tripModel
      .find(
        {
          ownerId,
          deletedAt: null,
          'route.startPlaceId': { $type: 'string' },
        },
        'route.startPlaceId',
      )
      .sort({ updatedAt: -1 })
      .limit(RECENT_TRIPS_SCANNED)
      .lean();
    const ids = (rows as unknown as { route: { startPlaceId: string } }[]).map(
      ({ route }) => route.startPlaceId,
    );
    return [...new Set(ids)].slice(0, limit);
  }

  async getTripById(
    tripId: string,
    viewerId: string,
  ): Promise<TripView | null> {
    const found = await this.tripModel.findOne({ tripId }, VIEW_FIELDS);
    if (!found) return null;
    const trip = found as unknown as TripRow;
    const lifecycle = lifecycleOf(trip, this.now(), TRIP_RETENTION_MS);
    if (lifecycle === 'purged') return null;
    if (lifecycle === 'deleted') {
      throw new GoneError(
        'Trip was deleted',
        trip.ownerId === viewerId ? 'restorable' : null,
      );
    }
    return {
      tripId: trip.tripId,
      tripDetails: trip.tripDetails,
      route: trip.route,
      vehicle: trip.vehicle,
      feesAndTolls: trip.feesAndTolls,
      name: trip.name,
      coverImage: trip.coverImage,
      ownerName: trip.ownerName,
      isOwner: trip.ownerId === viewerId,
      createdAt: trip.createdAt,
      updatedAt: trip.updatedAt,
      revision: trip.revision ?? 0,
    };
  }
}
