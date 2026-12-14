export interface DeletedTrip {
  tripId: string;
  name?: string;
}

/** Reads the trip the delete flow passes in the router state of My trips. */
export const deletedTripOf = (state: unknown): DeletedTrip | undefined => {
  const deleted = (state as { deletedTrip?: Partial<DeletedTrip> } | null)
    ?.deletedTrip;
  if (typeof deleted?.tripId !== 'string') return undefined;
  return {
    tripId: deleted.tripId,
    name: typeof deleted.name === 'string' ? deleted.name : undefined,
  };
};
