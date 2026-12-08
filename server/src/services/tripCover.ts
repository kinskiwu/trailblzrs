import type { ParksService } from './parksService.js';

interface TripWithParks {
  parkDetails: { parkId?: string | null }[];
}

const firstParkId = (tripDetails: TripWithParks[]) =>
  tripDetails.flatMap(({ parkDetails }) => parkDetails).find(Boolean)?.parkId ??
  undefined;

/** The catalog image of each trip's first park, in the order of `trips`; one park query for all. Days must already be date-sorted, as `buildTripDetails` leaves them. */
export const findCoverImages = async (
  parksService: Pick<ParksService, 'getParksByIds'>,
  trips: TripWithParks[][],
): Promise<(string | undefined)[]> => {
  const firstIds = trips.map(firstParkId);
  const wanted = [...new Set(firstIds.filter((id) => id !== undefined))];
  if (wanted.length === 0) return firstIds.map(() => undefined);

  const parks = await parksService.getParksByIds(wanted);
  const imageByParkId = new Map(
    parks.map(({ parkId, image }) => [parkId, image ?? undefined]),
  );
  return firstIds.map((id) => id && imageByParkId.get(id));
};
