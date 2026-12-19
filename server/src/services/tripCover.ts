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

export interface TripDayParks {
  date: string;
  parkIds: string[];
}

export interface TripStops {
  /** Every park of the trip in stored order, dated or not. */
  parkIds: string[];
  /** The dated days, sorted by date. */
  days: TripDayParks[];
}

export interface TripPhotos {
  parkImages?: string[];
  dayImages?: { date: string; image: string }[];
}

const MAX_PARK_PHOTOS = 5;

/** The photos of each trip's parks in route order, and each dated day's first park photo; one park query for all. */
export const findTripPhotos = async (
  parksService: Pick<ParksService, 'getParkImages'>,
  trips: TripStops[],
): Promise<TripPhotos[]> => {
  const wanted = [...new Set(trips.flatMap(({ parkIds }) => parkIds))];
  if (wanted.length === 0) return trips.map(() => ({}));

  const parks = await parksService.getParkImages(wanted);
  const imageByParkId = new Map(
    parks.map(({ parkId, image }) => [parkId, image ?? undefined]),
  );
  const imageOf = (parkId: string) => imageByParkId.get(parkId) || [];

  return trips.map(({ parkIds, days }) => {
    const parkImages = [...new Set(parkIds.flatMap(imageOf))].slice(
      0,
      MAX_PARK_PHOTOS,
    );
    const dayImages = days.flatMap(({ date, parkIds: dayParkIds }) => {
      const [image] = dayParkIds.flatMap(imageOf);
      return image ? [{ date, image }] : [];
    });
    return {
      ...(parkImages.length && { parkImages }),
      ...(dayImages.length && { dayImages }),
    };
  });
};
