export const TRIP_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;

export type TripLifecycle = 'live' | 'deleted' | 'purged';

/** A deleted trip is purged once its deletedAt is older than retentionMs; reads never wait on the TTL index. */
export const lifecycleOf = (
  trip: { deletedAt?: Date | null },
  now: number,
  retentionMs: number,
): TripLifecycle => {
  if (!trip.deletedAt) return 'live';
  return now - trip.deletedAt.getTime() > retentionMs ? 'purged' : 'deleted';
};

export const retentionCutoff = (now: number): Date =>
  new Date(now - TRIP_RETENTION_MS);
